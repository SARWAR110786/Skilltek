import { lockedTransaction, prisma } from "@/lib/prisma";

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_NAMES: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };

/** "Mon, Wed, Fri, 4:00 to 6:00 pm" */
export function whenText(b: { days: string[]; startTime: string | null; endTime: string | null }): string {
  const days = DAYS.filter((d) => b.days.includes(d));
  const dayText = days.length === 7 ? "Every day" : days.length === 6 && !days.includes("Sun") ? "Mon to Sat" : days.join(", ");
  const time = b.startTime && b.endTime ? `${clock(b.startTime)} to ${clock(b.endTime)}` : b.startTime ? `from ${clock(b.startTime)}` : "";
  return [dayText, time].filter(Boolean).join(", ") || "No time set";
}

export function clock(t: string): string {
  const [h, m] = t.split(":").map(Number);
  if (!Number.isFinite(h)) return t;
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Two batches meet at the same time: a shared day and overlapping hours. Without hours, a shared day is enough. */
export function clash(a: { days: string[]; startTime: string | null; endTime: string | null }, b: { days: string[]; startTime: string | null; endTime: string | null }): boolean {
  if (!a.days.some((d) => b.days.includes(d))) return false;
  if (!a.startTime || !a.endTime || !b.startTime || !b.endTime) return Boolean(a.startTime && b.startTime && a.startTime === b.startTime);
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

/** The batches of one course with their teacher, students and free seats. */
export async function batchesOf(courseId: string) {
  const rows = await prisma.batch.findMany({
    where: { courseId },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    include: {
      teachers: { where: { toDate: null }, include: { teacher: { include: { user: { select: { name: true } } } } } },
      _count: { select: { students: { where: { leftAt: null } }, attendance: true, challans: true, quizzes: true, assignments: true, assessments: true } },
    },
  });
  return rows.map((b) => ({
    ...b,
    teacher: b.teachers[0]?.teacher ?? null,
    count: b._count.students,
    free: b.seats == null ? null : Math.max(0, b.seats - b._count.students),
    full: b.seats != null && b._count.students >= b.seats,
    records: b._count.attendance + b._count.challans + b._count.quizzes + b._count.assignments + b._count.assessments,
  }));
}

export type CourseBatch = Awaited<ReturnType<typeof batchesOf>>[number];

/** Running and completed batches as one list to choose from: "CIT" when a course has one batch, "CIT, Evening" when it has more. */
export async function classList(teacherUserId?: string) {
  const rows = await prisma.batch.findMany({
    where: teacherUserId
      ? { OR: [{ teachers: { some: { toDate: null, teacher: { userId: teacherUserId } } } }, { course: { teacher: { userId: teacherUserId } }, teachers: { none: { toDate: null } } }] }
      : {},
    orderBy: [{ course: { title: "asc" } }, { status: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, status: true, courseId: true, course: { select: { title: true, _count: { select: { batches: true } } } } },
  });
  return rows.map((b) => ({
    id: b.id,
    courseId: b.courseId,
    courseTitle: b.course.title,
    completed: b.status === "COMPLETED",
    title: `${b.course.title}${b.course._count.batches > 1 ? `, ${b.name}` : ""}${b.status === "COMPLETED" ? " (completed)" : ""}`,
  }));
}

const DAY = 86_400_000;

/** Who was in a batch on a day: joined before the day ended, and had not left when it began. */
export function onDay(date: Date) {
  return { joinedAt: { lt: new Date(date.getTime() + DAY) }, OR: [{ leftAt: null }, { leftAt: { gt: date } }] };
}

/**
 * The attendance of a batch's students on one day. Records from before batches have no batch;
 * they belong to the student's own course, so they show in that course's batch.
 */
export async function attendanceOfBatch(batch: { id: string; courseId: string }, date: Date) {
  const members = await prisma.batchStudent.findMany({
    where: { batchId: batch.id, ...onDay(date), student: { exitReason: null } },
    orderBy: { student: { admissionNo: "asc" } },
    select: { studentId: true, student: { select: { admissionNo: true, courseId: true, user: { select: { name: true, email: true } } } } },
  });
  const ids = members.map((m) => m.studentId);
  const rows = ids.length ? await prisma.attendance.findMany({ where: { studentId: { in: ids }, date, OR: [{ batchId: batch.id }, { batchId: null }] } }) : [];
  const own = new Set(members.filter((m) => m.student.courseId === batch.courseId).map((m) => m.studentId));
  const status: Record<string, string> = {};
  for (const r of rows) {
    if (r.batchId === batch.id) status[r.studentId] = r.status;
    else if (own.has(r.studentId) && !(r.studentId in status)) status[r.studentId] = r.status;
  }
  return {
    students: members.map((m) => ({ id: m.studentId, name: m.student.user.name, email: m.student.user.email, admissionNo: m.student.admissionNo })),
    status,
  };
}

/** Every running batch as a choice for forms: "Evening, Mon, Wed, 4:00 pm to 6:00 pm, 3 seats free". */
export async function batchChoices() {
  const rows = await prisma.batch.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true, courseId: true, name: true, days: true, startTime: true, endTime: true, seats: true, _count: { select: { students: { where: { leftAt: null } } } } },
  });
  return rows.map((b) => {
    const free = b.seats == null ? null : Math.max(0, b.seats - b._count.students);
    return { id: b.id, courseId: b.courseId, label: `${b.name}, ${whenText(b)}${free != null && free > 0 ? `, ${free} ${free === 1 ? "seat" : "seats"} free` : ""}`, full: free === 0 };
  });
}

/**
 * Puts a student into the chosen batch of their course, after a save placed them in the first one.
 * Returns false if the batch filled up meanwhile; the student then stays where they were placed.
 */
export async function chooseBatch(studentId: string, courseId: string, batchId: string): Promise<boolean> {
  return lockedTransaction(async (tx) => {
    const target = await tx.batch.findFirst({ where: { id: batchId, courseId, status: "ACTIVE" }, select: { id: true, seats: true } });
    if (!target) return false;
    await tx.$queryRaw`select id from "Batch" where id = ${target.id} for update`;
    const now = await tx.batchStudent.findFirst({ where: { studentId, leftAt: null, batch: { courseId } } });
    if (now?.batchId === target.id) return true;
    const taken = await tx.batchStudent.count({ where: { batchId: target.id, leftAt: null } });
    if (target.seats != null && taken >= target.seats) return false;
    if (now) {
      // Placed a moment ago with no records yet: replace it. Otherwise keep it in the history.
      const fresh = Date.now() - now.joinedAt.getTime() < 120_000;
      if (fresh) await tx.batchStudent.delete({ where: { id: now.id } });
      else await tx.batchStudent.update({ where: { id: now.id }, data: { leftAt: new Date() } });
    }
    await tx.batchStudent.create({ data: { batchId: target.id, studentId, fee: now?.fee ?? null } });
    return true;
  });
}
