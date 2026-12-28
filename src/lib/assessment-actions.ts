"use server";


import { guard } from "@/lib/safe-action";
import { recorded, paperAdded, paperChanged, paperMarked, paperDeleted } from "@/lib/activity";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { sessionFor } from "@/lib/auth";
import { parseDateInput } from "@/lib/utils";
import { ASSESSMENT_TYPES, assessmentAccess, assessmentsPath, editsAssessment, opensAssessment, readAssessmentClass, sheetWhere } from "@/lib/assessments";

const MAX_TOTAL = 10_000;

async function requireManager() {
  const user = await sessionFor("tests");
  if (!user || (user.role !== "ADMIN" && user.role !== "TEACHER")) redirect("/login");
  const acc = (await assessmentAccess(user))!;
  return { user, acc, base: assessmentsPath(user.role) };
}

/**
 * Loads an assessment the current user may open (to enter marks), or sends them back to the list.
 * With edit, only one they may change: the office, the batch's teacher, or the teacher who made it for all batches.
 */
async function ownedAssessment(id: string, edit = false) {
  const ctx = await requireManager();
  const assessment = id
    ? await prisma.assessment.findUnique({ where: { id }, select: { id: true, courseId: true, batchId: true, createdById: true, totalMarks: true } })
    : null;
  if (!assessment || !opensAssessment(ctx.acc, assessment) || (edit && !editsAssessment(ctx.acc, assessment))) redirect(`${ctx.base}?error=notfound`);
  return { ...ctx, assessment };
}

function readFields(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 150);
  const rawType = String(formData.get("type") ?? "");
  const type = (ASSESSMENT_TYPES as readonly string[]).includes(rawType) ? rawType : "";
  const description = String(formData.get("description") ?? "").trim().slice(0, 2000);
  const totalMarks = Math.round(Number(formData.get("totalMarks") ?? 0) * 100) / 100;
  const date = String(formData.get("date") ?? "");
  const valid =
    !!title &&
    !!type &&
    Number.isFinite(totalMarks) &&
    totalMarks > 0 &&
    totalMarks <= MAX_TOTAL &&
    /^\d{4}-\d{2}-\d{2}$/.test(date);
  return { title, type, description, totalMarks, date, valid };
}

async function createAssessment__impl(formData: FormData) {
  const { user, acc, base } = await requireManager();
  const f = readFields(formData);
  // A class this user may use: a teacher's batch, or for the office also a whole course.
  const cls = await readAssessmentClass(acc, String(formData.get("classId") ?? ""));
  if (!f.valid || !cls) redirect(`${base}?error=required`);
  const { courseId, batchId } = cls;

  const created = await prisma.assessment.create({
    data: {
      title: f.title,
      type: f.type,
      description: f.description || null,
      courseId,
      batchId,
      totalMarks: f.totalMarks,
      date: parseDateInput(f.date),
      createdById: user.id,
    },
    select: { id: true },
  });

  revalidatePath(base);
  redirect(`${base}/${created.id}?created=1`);
}

async function updateAssessment__impl(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { base, assessment } = await ownedAssessment(id, true);
  const f = readFields(formData);
  if (!f.valid) redirect(`${base}/${id}?error=required`);

  // Lowering the total must not leave marks above it.
  const above = await prisma.assessmentMark.count({
    where: { assessmentId: assessment.id, marks: { gt: f.totalMarks } },
  });
  if (above > 0) redirect(`${base}/${id}?error=total`);

  await prisma.assessment.update({
    where: { id: assessment.id },
    data: {
      title: f.title,
      type: f.type,
      description: f.description || null,
      totalMarks: f.totalMarks,
      date: parseDateInput(f.date),
    },
  });

  revalidatePath(`${base}/${id}`);
  revalidatePath("/student/assessments");
  redirect(`${base}/${id}?updated=1`);
}

/**
 * Saves every row of the marks sheet. Per student:
 *  - status MARKED (or blank) + marks  -> marked
 *  - status ABSENT / NOT_SUBMITTED      -> saved without marks
 *  - blank status and blank marks       -> no record (not entered)
 */
async function saveAssessmentMarks__impl(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { acc, base, assessment } = await ownedAssessment(id);

  const studentIds = Array.from(
    new Set(formData.getAll("studentId").map((v) => String(v)).filter(Boolean)),
  );
  // Only students on this marks sheet: of the course (or the batch), and for a teacher only their own.
  const allowed = new Set(
    (
      await prisma.student.findMany({
        where: { AND: [{ id: { in: studentIds } }, await sheetWhere(acc, assessment, studentIds)] },
        select: { id: true },
      })
    ).map((s) => s.id),
  );

  const upserts: {
    studentId: string;
    status: "MARKED" | "ABSENT" | "NOT_SUBMITTED";
    marks: number | null;
    remarks: string | null;
  }[] = [];
  const clear: string[] = [];
  let invalid = false;

  for (const studentId of studentIds) {
    if (!allowed.has(studentId)) continue;
    const status = String(formData.get(`status_${studentId}`) ?? "");
    const rawMarks = String(formData.get(`marks_${studentId}`) ?? "").trim();
    const remarks = String(formData.get(`remarks_${studentId}`) ?? "").trim().slice(0, 300) || null;

    if (status === "ABSENT" || status === "NOT_SUBMITTED") {
      upserts.push({ studentId, status, marks: null, remarks });
      continue;
    }
    if (rawMarks === "") {
      clear.push(studentId);
      continue;
    }
    const marks = Math.round(Number(rawMarks) * 100) / 100;
    if (!Number.isFinite(marks) || marks < 0 || marks > assessment.totalMarks) {
      invalid = true;
      continue;
    }
    upserts.push({ studentId, status: "MARKED", marks, remarks });
  }

  if (invalid) redirect(`${base}/${id}?error=marks`);

  await prisma.$transaction([
    ...upserts.map((u) =>
      prisma.assessmentMark.upsert({
        where: { assessmentId_studentId: { assessmentId: assessment.id, studentId: u.studentId } },
        create: { assessmentId: assessment.id, ...u },
        update: { status: u.status, marks: u.marks, remarks: u.remarks },
      }),
    ),
    prisma.assessmentMark.deleteMany({
      where: { assessmentId: assessment.id, studentId: { in: clear } },
    }),
  ]);

  revalidatePath(`${base}/${id}`);
  revalidatePath(base);
  revalidatePath("/student/assessments");
  redirect(`${base}/${id}?saved=1`);
}

async function deleteAssessment__impl(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { base, assessment } = await ownedAssessment(id, true);
  await prisma.assessment.delete({ where: { id: assessment.id } });
  revalidatePath(base);
  revalidatePath("/student/assessments");
  redirect(`${base}?deleted=1`);
}

// Friendly errors instead of the crash page (see lib/safe-action.ts).
export async function createAssessment(...args: Parameters<typeof createAssessment__impl>) {
  return guard(() => recorded(paperAdded, args[0], () => createAssessment__impl(...args)));
}

export async function updateAssessment(...args: Parameters<typeof updateAssessment__impl>) {
  return guard(() => recorded(paperChanged, args[0], () => updateAssessment__impl(...args)));
}

export async function saveAssessmentMarks(...args: Parameters<typeof saveAssessmentMarks__impl>) {
  return guard(() => recorded(paperMarked, args[0], () => saveAssessmentMarks__impl(...args)));
}

export async function deleteAssessment(...args: Parameters<typeof deleteAssessment__impl>) {
  return guard(() => recorded(paperDeleted, args[0], () => deleteAssessment__impl(...args)));
}
