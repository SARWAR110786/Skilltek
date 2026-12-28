"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { batchChanged, batchDeleted, batchMove, batchStatus, batchStudentAdded } from "@/lib/activity";
import { recorded } from "@/lib/activity";
import { DAYS, clash } from "@/lib/batches";
import { getSession } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { lockedTransaction, prisma } from "@/lib/prisma";
import { guard } from "@/lib/safe-action";
import { dateInputValue, parseDateInput } from "@/lib/utils";

const text = (f: FormData, k: string, max = 80) => String(f.get(k) ?? "").trim().slice(0, max);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const page = (course: string, more = "") => `/admin/courses/${encodeURIComponent(course)}${more}`;
function refresh(course: string) {
  for (const p of ["/admin/courses", page(course), "/admin/students", "/admin/teachers", "/admin/attendance", "/admin/challans"]) revalidatePath(p);
}
/** A date from the form, or today. Never in the far past or future. */
function day(f: FormData, k: string): Date | null {
  const t = text(f, k, 10) || dateInputValue();
  return DATE.test(t) && t >= "2000-01-01" && t <= "2100-12-31" && !Number.isNaN(Date.parse(t)) ? parseDateInput(t) : null;
}
const isOwner = async () => (await getSession())?.role === "ADMIN";

async function saveBatch__impl(f: FormData) {
  await requireUser("ADMIN", "courses");
  const courseId = text(f, "courseId", 40), id = text(f, "id", 60);
  const back = (key: string) => page(courseId, `?${id ? `edit=${id}` : "add=1"}&error=${key}`);
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
  if (!course) redirect("/admin/courses");
  const name = text(f, "name", 60);
  const days = DAYS.filter((d) => f.getAll("days").includes(d));
  const startTime = text(f, "startTime", 5) || null, endTime = text(f, "endTime", 5) || null;
  const room = text(f, "room", 40) || null;
  const startDate = text(f, "startDate", 10), endDate = text(f, "endDate", 10);
  const seatsText = text(f, "seats", 6), feeText = text(f, "fee", 12);
  const seats = seatsText ? Number(seatsText) : null, fee = feeText ? Number(feeText) : null;
  if (name.length < 2) redirect(back("name"));
  if ((startTime && !TIME.test(startTime)) || (endTime && !TIME.test(endTime)) || (startTime && endTime && endTime <= startTime)) redirect(back("time"));
  if ((startDate && !DATE.test(startDate)) || (endDate && !DATE.test(endDate)) || (startDate && endDate && endDate < startDate)) redirect(back("dates"));
  if (seats !== null && (!Number.isInteger(seats) || seats < 1 || seats > 10000)) redirect(back("seats"));
  if (fee !== null && (!Number.isFinite(fee) || fee < 0 || fee > 10_000_000)) redirect(back("fee"));
  if (await prisma.batch.count({ where: { courseId, name: { equals: name, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } })) redirect(back("taken"));

  const teacherId = text(f, "teacherId", 40) || null;
  const when = { days, startTime, endTime };
  if (teacherId) {
    if (!(await prisma.teacher.count({ where: { id: teacherId } }))) redirect(back("teacher"));
    // A teacher cannot be in two running batches at the same time.
    const theirs = await prisma.batch.findMany({ where: { status: "ACTIVE", teachers: { some: { teacherId, toDate: null } }, ...(id ? { id: { not: id } } : {}) }, select: { days: true, startTime: true, endTime: true } });
    if (theirs.some((b) => clash(b, when))) redirect(back("busy"));
  }
  const data = { name, days, startTime, endTime, room, seats, fee, startDate: startDate ? parseDateInput(startDate) : null, endDate: endDate ? parseDateInput(endDate) : null };
  const from = day(f, "teacherFrom");
  if (!from) redirect(back("dates"));

  const saved = await lockedTransaction(async (tx) => {
    const b = id
      ? await tx.batch.update({ where: { id, courseId }, data, select: { id: true } })
      : await tx.batch.create({ data: { ...data, courseId }, select: { id: true } });
    const now = await tx.batchTeacher.findFirst({ where: { batchId: b.id, toDate: null } });
    if ((now?.teacherId ?? null) !== teacherId) {
      // The old teacher keeps the records up to the day before; the new one starts on the chosen day.
      if (now) await tx.batchTeacher.update({ where: { id: now.id }, data: { toDate: from! < now.fromDate ? now.fromDate : from! } });
      if (teacherId) await tx.batchTeacher.create({ data: { batchId: b.id, teacherId, fromDate: id ? from! : new Date() } });
      // With one running batch, the course teacher is the batch teacher, as before batches.
      const running = await tx.batch.count({ where: { courseId, status: "ACTIVE" } });
      if (running === 1) await tx.course.update({ where: { id: courseId }, data: { teacherId } });
    }
    return b;
  });
  refresh(courseId);
  redirect(page(courseId, `?saved=${saved.id}`));
}

async function setBatchStatus__impl(f: FormData) {
  await requireUser("ADMIN", "courses");
  const id = text(f, "id", 60), status = text(f, "status", 12) === "COMPLETED" ? "COMPLETED" : "ACTIVE";
  const b = await prisma.batch.findUnique({ where: { id }, select: { courseId: true } });
  if (!b) redirect("/admin/courses");
  await prisma.batch.update({ where: { id }, data: { status } });
  refresh(b.courseId);
  redirect(page(b.courseId, `?status=${status === "COMPLETED" ? "done" : "open"}`));
}

/** Only an empty batch can go. One with students or records is marked completed instead. */
async function deleteBatch__impl(f: FormData) {
  await requireUser("ADMIN", "courses", true);
  const id = text(f, "id", 60);
  const b = await prisma.batch.findUnique({ where: { id }, include: { _count: { select: { students: true, attendance: true, challans: true, quizzes: true, assignments: true, assessments: true } } } });
  if (!b) redirect("/admin/courses");
  const used = Object.values(b._count).some((n) => n > 0);
  if (used) redirect(page(b.courseId, "?error=inuse"));
  if ((await prisma.batch.count({ where: { courseId: b.courseId } })) <= 1) redirect(page(b.courseId, "?error=last"));
  await lockedTransaction(async (tx) => {
    await tx.batchTeacher.deleteMany({ where: { batchId: id } });
    await tx.batch.delete({ where: { id } });
  });
  refresh(b.courseId);
  redirect(page(b.courseId, "?deleted=1"));
}

/** Locks the batch, so two people cannot take its last seat at the same moment. Returns how many are in it now. */
async function seatsTaken(tx: Parameters<Parameters<typeof lockedTransaction>[0]>[0], batchId: string) {
  await tx.$queryRaw`select id from public."Batch" where id = ${batchId} for update`;
  return tx.batchStudent.count({ where: { batchId, leftAt: null } });
}

async function moveStudent__impl(f: FormData) {
  await requireUser("ADMIN", "courses");
  const memberId = text(f, "memberId", 60), to = text(f, "to", 60);
  const m = await prisma.batchStudent.findUnique({ where: { id: memberId }, include: { batch: { select: { courseId: true } } } });
  if (!m || m.leftAt) redirect("/admin/courses");
  const course = m.batch.courseId, back = (k: string) => page(course, `?batch=${m.batchId}&move=${memberId}&error=${k}`);
  const target = await prisma.batch.findUnique({ where: { id: to }, select: { id: true, courseId: true, seats: true, status: true } });
  if (!target || target.id === m.batchId || target.courseId !== course || target.status !== "ACTIVE") redirect(back("target"));
  const from = day(f, "from");
  if (!from || from < m.joinedAt) redirect(back("from"));
  const done = await lockedTransaction(async (tx) => {
    const taken = await seatsTaken(tx, target.id);
    if (target.seats != null && taken >= target.seats) return false;
    // The old batch keeps everything up to this day: attendance, results and challans stay where they were.
    await tx.batchStudent.update({ where: { id: memberId }, data: { leftAt: from! } });
    await tx.batchStudent.create({ data: { batchId: target.id, studentId: m.studentId, joinedAt: from!, fee: m.fee } });
    return true;
  });
  if (!done) redirect(back("full"));
  refresh(course);
  redirect(page(course, `?batch=${target.id}&moved=1`));
}

/** Puts a student into a batch, also one of another course. Only the owner may go past the seats. */
async function addToBatch__impl(f: FormData) {
  await requireUser("ADMIN", "courses");
  const batchId = text(f, "batchId", 60), studentId = text(f, "studentId", 60);
  const b = await prisma.batch.findUnique({ where: { id: batchId }, select: { courseId: true, seats: true, status: true } });
  if (!b) redirect("/admin/courses");
  const back = (k: string) => page(b.courseId, `?batch=${batchId}&adding=1&error=${k}`);
  const s = await prisma.student.findUnique({ where: { id: studentId }, select: { exitReason: true, courseId: true } });
  if (!s || s.exitReason !== null || b.status !== "ACTIVE") redirect(back("student"));
  const extra = f.get("extra") === "yes" && (await isOwner());
  const fee = text(f, "fee", 12) ? Number(text(f, "fee", 12)) : null;
  if (fee !== null && (!Number.isFinite(fee) || fee < 0 || fee > 10_000_000)) redirect(back("fee"));
  const result = await lockedTransaction(async (tx) => {
    if (await tx.batchStudent.count({ where: { batchId, studentId, leftAt: null } })) return "already";
    const taken = await seatsTaken(tx, batchId);
    if (b.seats != null && taken >= b.seats && !extra) return "full";
    // In the same course they move here; another course is a second batch with its own fee.
    if (s.courseId === b.courseId) await tx.batchStudent.updateMany({ where: { studentId, leftAt: null, batch: { courseId: b.courseId } }, data: { leftAt: new Date() } });
    await tx.batchStudent.create({ data: { batchId, studentId, fee } });
    if (!s.courseId) await tx.student.update({ where: { id: studentId }, data: { courseId: b.courseId } });
    return "ok";
  });
  if (result !== "ok") redirect(back(result));
  refresh(b.courseId);
  redirect(page(b.courseId, `?batch=${batchId}&added=1`));
}

export async function saveBatch(f: FormData) { return guard(() => recorded(batchChanged, f, () => saveBatch__impl(f))); }
export async function setBatchStatus(f: FormData) { return guard(() => recorded(batchStatus, f, () => setBatchStatus__impl(f))); }
export async function deleteBatch(f: FormData) { return guard(() => recorded(batchDeleted, f, () => deleteBatch__impl(f))); }
export async function moveStudent(f: FormData) { return guard(() => recorded(batchMove, f, () => moveStudent__impl(f))); }
export async function addToBatch(f: FormData) { return guard(() => recorded(batchStudentAdded, f, () => addToBatch__impl(f))); }
