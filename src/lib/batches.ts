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
      ? { teachers: { some: { toDate: null, teacher: { userId: teacherUserId } } } }
      : {},
    orderBy: [{ course: { title: "asc" } }, { status: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, status: true, courseId: true, course: { select: { title: true, _count: { select: { batches: true } } } } },
  });
  return rows.map((b) => ({
    id: b.id,
    courseId: b.courseId,
    courseTitle: b.course.title,
    completed: b.status === "COMPLETED",
    name: b.name,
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
    await tx.$queryRaw`select id from public."Batch" where id = ${target.id} for update`;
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

/**
 * A teacher's access comes only from the batches given to them now (also completed ones, to look back).
 * courseIds are the courses of those batches. A teacher with no batch gets empty lists.
 */
export async function teacherScope(userId: string) {
  const t = await prisma.teacher.findUnique({
    where: { userId },
    select: {
      id: true,
      batches: {
        where: { toDate: null },
        orderBy: { batch: { course: { title: "asc" } } },
        select: { batch: { select: { id: true, name: true, status: true, days: true, startTime: true, endTime: true, room: true, seats: true, courseId: true, course: { select: { title: true, _count: { select: { batches: true } } } } } } },
      },
    },
  });
  const batches = (t?.batches ?? []).map(({ batch: b }) => ({
    ...b,
    completed: b.status === "COMPLETED",
    title: b.course._count.batches > 1 ? `${b.course.title}, ${b.name}` : b.course.title,
  }));
  return { teacherId: t?.id ?? null, batches, batchIds: batches.map((b) => b.id), courseIds: [...new Set(batches.map((b) => b.courseId))] };
}
export type Scope = { batchIds: string[]; courseIds: string[] };

/** Work (quizzes, assignments, assessments) for these batches: made for one of them, or for all batches of their course. */
export function workOf(scope: Scope) {
  return { OR: [{ batchId: { in: scope.batchIds } }, { batchId: null, courseId: { in: scope.courseIds } }] };
}

/** A teacher may change work of their batches, and their own work made for all batches of their course. */
export function mayEdit(scope: Scope & { teacherId: string | null }, item: { batchId: string | null; courseId: string; teacherId: string | null }) {
  if (item.batchId) return scope.batchIds.includes(item.batchId);
  return scope.courseIds.includes(item.courseId) && item.teacherId === scope.teacherId;
}

/** The students a teacher can see: in one of their batches now. With a course, only that course's batches. */
export async function scopeStudentIds(scope: Scope, courseId?: string, batchId?: string | null) {
  const ids = batchId ? scope.batchIds.filter((b) => b === batchId) : scope.batchIds;
  if (!ids.length) return [];
  const rows = await prisma.batchStudent.findMany({
    where: { batchId: { in: ids }, leftAt: null, ...(courseId ? { batch: { courseId } } : {}) },
    select: { studentId: true },
  });
  return [...new Set(rows.map((r) => r.studentId))];
}

/** A student's batches now, their courses, and the timing to show them. */
export async function studentScope(studentId: string) {
  const rows = await prisma.batchStudent.findMany({
    where: { studentId, leftAt: null },
    orderBy: { joinedAt: "asc" },
    select: { batch: { select: { id: true, name: true, days: true, startTime: true, endTime: true, room: true, status: true, courseId: true, course: { select: { title: true } }, teachers: { where: { toDate: null }, select: { teacher: { select: { user: { select: { name: true } } } } } } } } },
  });
  const batches = rows.map(({ batch: b }) => ({ ...b, teacher: b.teachers[0]?.teacher.user.name ?? null }));
  return { batches, batchIds: batches.map((b) => b.id), courseIds: [...new Set(batches.map((b) => b.courseId))] };
}

/** For a teacher with no profile: no batches, nothing to open. */
export const NO_SCOPE: Awaited<ReturnType<typeof teacherScope>> = { teacherId: null, batches: [], batchIds: [], courseIds: [] };

/** What a student may see: their batches now, and their own course for work made for all batches. */
export async function studentWork(student: { id: string; courseId: string | null }) {
  const s = await studentScope(student.id);
  return { ...s, courseIds: [...new Set([...s.courseIds, ...(student.courseId ? [student.courseId] : [])])] };
}

/** True if the work is for one of these batches, or for all batches of one of these courses. */
export function sees(scope: Scope, item: { batchId: string | null; courseId: string }) {
  return item.batchId ? scope.batchIds.includes(item.batchId) : scope.courseIds.includes(item.courseId);
}

/**
 * A teacher may see (and mark) one student's result on a piece of work: work of their batch, or work made
 * for all batches of their course when the student is in one of their batches of that course.
 */
export async function teacherSeesResult(scope: Scope, work: { batchId: string | null; courseId: string }, studentId: string) {
  if (work.batchId) return scope.batchIds.includes(work.batchId);
  if (!scope.courseIds.includes(work.courseId)) return false;
  return (await prisma.batchStudent.count({ where: { studentId, leftAt: null, batchId: { in: scope.batchIds }, batch: { courseId: work.courseId } } })) > 0;
}

/** Notices a student or teacher sees: for everyone, or for one of their own batches. */
export function noticesFor(target: "STUDENTS" | "TEACHERS", batchIds: string[]) {
  return { target: { in: ["ALL", target] as ("ALL" | "STUDENTS" | "TEACHERS")[] }, OR: [{ batchId: null }, { batchId: { in: batchIds } }] };
}

/**
 * The batch each student's old fees (challans with no batch) belong to: their batch of their own course, the first one
 * they are in now, or the last one they were in. So the batches of a course add up to the course total.
 */
export async function homeBatches(studentIds: string[]) {
  const rows = studentIds.length
    ? await prisma.batchStudent.findMany({
        where: { studentId: { in: studentIds } },
        orderBy: { joinedAt: "asc" },
        select: { studentId: true, batchId: true, leftAt: true, batch: { select: { courseId: true } }, student: { select: { courseId: true } } },
      })
    : [];
  const home = new Map<string, string>();
  for (const r of rows.filter((x) => x.batch.courseId === x.student.courseId && x.leftAt === null)) if (!home.has(r.studentId)) home.set(r.studentId, r.batchId);
  for (const r of rows.filter((x) => x.batch.courseId === x.student.courseId).reverse()) if (!home.has(r.studentId)) home.set(r.studentId, r.batchId);
  return home;
}

/**
 * Fee challans of a course (old ones of its students and those of its batches), or of one batch. Old challans (no
 * batch) are from before batches, so they stay with the course's first batch, like other old records.
 */
export async function feeScope(course: string, batch?: string) {
  if (batch) {
    const b = await prisma.batch.findUnique({ where: { id: batch }, select: { id: true, courseId: true } });
    if (!b) return { where: { id: "__none__" } };
    const first = await firstBatchOf(b.courseId);
    return { where: first === b.id ? { OR: [{ batchId: b.id }, { batchId: null, student: { courseId: b.courseId } }] } : { batchId: b.id } };
  }
  if (!course) return { where: {} };
  return { where: { OR: [{ batchId: null, student: { courseId: course } }, { batch: { courseId: course } }] } };
}

/** Courses not joined into another course. A joined course is hidden; its batch lives in the other course now. */
export const OPEN_COURSE = { joinedBatches: { none: {} } };

/**
 * The batch that holds a course's records from before batches (they have no batch): its Main batch, made for every
 * course with the id "b_" + course id, or else its oldest batch. Records of a joined course got their own batch.
 */
export function firstBatches(batches: { id: string; courseId: string; createdAt: Date }[]) {
  const first = new Map<string, string>();
  for (const b of [...batches].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())) if (!first.has(b.courseId)) first.set(b.courseId, b.id);
  for (const b of batches) if (b.id === `b_${b.courseId}`) first.set(b.courseId, b.id);
  return first;
}
export async function firstBatchOf(courseId: string) {
  return firstBatches(await prisma.batch.findMany({ where: { courseId }, select: { id: true, courseId: true, createdAt: true } })).get(courseId);
}
