"use server";


import { guard } from "@/lib/safe-action";
import { recorded, workGraded, workGradedAll } from "@/lib/activity";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser, getTeacherProfile } from "@/lib/guard";
import { scopeStudentIds, teacherSeesResult } from "@/lib/batches";

async function gradeSubmission__impl(formData: FormData) {
  const user = await requireUser("TEACHER");
  const teacher = await getTeacherProfile(user.id);
  const id = String(formData.get("id") ?? "");
  if (!teacher || !id) return;
  const submission = await prisma.assignmentSubmission.findUnique({
    where: { id },
    include: { assignment: { select: { teacherId: true, marks: true, batchId: true, courseId: true } } },
  });
  // Work of this teacher's batch, or their own student's work made for all batches.
  if (!submission || !(await teacherSeesResult(teacher.scope, submission.assignment, submission.studentId))) return;
  // A blank box means "not graded yet" (Number("") would wrongly be 0), and
  // marks are whole numbers in the database, so round instead of failing.
  const raw = String(formData.get("marksObtained") ?? "").trim();
  const marks = Number(raw);
  const marksObtained =
    raw === "" || !Number.isFinite(marks)
      ? null
      : Math.max(0, Math.min(submission.assignment.marks || marks, Math.round(marks)));
  await prisma.assignmentSubmission.update({
    where: { id },
    data: { marksObtained },
  });
  revalidatePath(`/teacher/assignments/${submission.assignmentId}`);
  revalidatePath(`/teacher/assignments/${submission.assignmentId}/submissions`);

  const returnTo = String(formData.get("returnTo") ?? "");
  if (returnTo.startsWith("/teacher/assignments/")) {
    revalidatePath(returnTo);
    redirect(`${returnTo}?graded=1`);
  }
}

async function gradeSubmissionsBulk__impl(formData: FormData) {
  const user = await requireUser("TEACHER");
  const teacher = await getTeacherProfile(user.id);
  const assignmentId = String(formData.get("assignmentId") ?? "");
  if (!teacher || !assignmentId) return;

  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: { id: true, teacherId: true, marks: true, batchId: true, courseId: true },
  });
  if (!assignment || !(assignment.batchId ? teacher.scope.batchIds.includes(assignment.batchId) : teacher.scope.courseIds.includes(assignment.courseId))) return;
  // For work made for all batches, only this teacher's own students can be marked.
  const mine = assignment.batchId ? null : new Set(await scopeStudentIds(teacher.scope, assignment.courseId));

  const updates: { id: string; marksObtained: number | null }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("marks_")) continue;
    const id = key.slice("marks_".length);
    if (!id) continue;
    const raw = String(value ?? "");
    if (raw === "") {
      updates.push({ id, marksObtained: null });
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) continue;
    updates.push({
      id,
      marksObtained: Math.max(0, Math.min(assignment.marks, Math.round(n))),
    });
  }

  const ids = updates.map((u) => u.id);
  if (ids.length > 0) {
    const valid = await prisma.assignmentSubmission.findMany({
      where: { id: { in: ids }, assignmentId: assignment.id },
      select: { id: true, studentId: true },
    });
    const validIds = new Set(valid.filter((v) => !mine || mine.has(v.studentId)).map((v) => v.id));
    const safe = updates.filter((u) => validIds.has(u.id));
    if (safe.length > 0) {
      await prisma.$transaction(
        safe.map((u) =>
          prisma.assignmentSubmission.update({
            where: { id: u.id },
            data: { marksObtained: u.marksObtained },
          }),
        ),
      );
    }
  }

  revalidatePath(`/teacher/assignments/${assignment.id}`);
  revalidatePath(`/teacher/assignments/${assignment.id}/submissions`);
  revalidatePath("/teacher/assignments");
  redirect(`/teacher/assignments/${assignment.id}/submissions?saved=1`);
}

// Friendly errors instead of the crash page (see lib/safe-action.ts).
export async function gradeSubmission(...args: Parameters<typeof gradeSubmission__impl>) {
  return guard(() => recorded(workGraded, args[0], () => gradeSubmission__impl(...args)));
}

export async function gradeSubmissionsBulk(...args: Parameters<typeof gradeSubmissionsBulk__impl>) {
  return guard(() => recorded(workGradedAll, args[0], () => gradeSubmissionsBulk__impl(...args)));
}
