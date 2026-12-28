import { prisma } from "@/lib/prisma";
import { dateInputValue } from "@/lib/utils";
import { firstBatches } from "@/lib/batches";

type Member = { batchId: string; courseId: string; from: string; until: string | null };

/**
 * Who was in which batch, day by day, for reports and the Performance page. Days are Pakistan dates (YYYY-MM-DD).
 * Work for one batch counts only for its students; work with no batch counts for the whole course, as before batches.
 */
export async function batchMonth(studentIds: string[], from: Date, until: Date) {
  const [rows, all] = await Promise.all([studentIds.length
    ? prisma.batchStudent.findMany({
        where: { studentId: { in: studentIds }, joinedAt: { lt: until }, OR: [{ leftAt: null }, { leftAt: { gt: from } }] },
        select: { studentId: true, batchId: true, joinedAt: true, leftAt: true, batch: { select: { courseId: true } } },
      })
    : [], prisma.batch.findMany({ select: { id: true, courseId: true, createdAt: true } })]);
  // Records with no batch are from before batches: they belong to the course's first batch.
  const first = firstBatches(all);
  const of = new Map<string, Member[]>();
  for (const r of rows) of.set(r.studentId, [...(of.get(r.studentId) ?? []), { batchId: r.batchId, courseId: r.batch.courseId, from: dateInputValue(r.joinedAt), until: r.leftAt ? dateInputValue(r.leftAt) : null }]);
  const list = (s: string) => of.get(s) ?? [];
  return {
    /** In this batch at some time in the window. */
    inBatch: (s: string, b: string) => list(s).some((m) => m.batchId === b),
    /** In this batch on this day. */
    onDay: (s: string, b: string, day: string) => list(s).some((m) => m.batchId === b && m.from <= day && (m.until === null || day < m.until)),
    /** The first batch of a course: old records (no batch) are its records. */
    firstOf: (courseId: string) => first.get(courseId),
    /** The student's batches of one course in the window. */
    batchesIn: (s: string, courseId: string) => [...new Set(list(s).filter((m) => m.courseId === courseId).map((m) => m.batchId))],
  };
}
export type BatchMonth = Awaited<ReturnType<typeof batchMonth>>;

/**
 * Is this piece of work for this student's row? Only work of the row's course. A batch's work is for its students,
 * work with no batch for the whole course.
 */
export function workFor(w: { batchId: string | null; courseId: string }, p: { id: string; courseId: string }, m: BatchMonth) {
  return w.courseId === p.courseId && (!w.batchId || m.inBatch(p.id, w.batchId));
}

/**
 * Attendance days of each student: the days their class met since they joined. Rows from before batches belong to the
 * course; a batch's rows to its students while they were in it. Only rows of the student's own course count.
 */
export function attendanceDays(
  pupils: { id: string; courseId: string; joined: string }[],
  rows: { studentId: string; batchId: string | null; day: string; present: boolean }[],
  m: BatchMonth,
  batchCourse: Map<string, string>,
  only?: string,
) {
  const course = new Map(pupils.map((p) => [p.id, p.courseId]));
  const held = new Map<string, Set<string>>(), marks = new Map<string, Map<string, boolean>>();
  for (const r of rows) {
    const c = course.get(r.studentId);
    if (!c) continue;
    if (r.batchId ? batchCourse.get(r.batchId) !== c || (only && r.batchId !== only) : false) continue;
    const key = r.batchId ? `b:${r.batchId}` : `c:${c}`;
    held.set(key, (held.get(key) ?? new Set()).add(r.day));
    const mine = marks.get(r.studentId) ?? new Map<string, boolean>();
    mine.set(r.day, mine.get(r.day) === true || r.present);
    marks.set(r.studentId, mine);
  }
  const days = new Map<string, { held: number; present: number; absent: string[] }>();
  const classDays = new Map<string, Set<string>>();
  for (const p of pupils) {
    // Old days (no batch) are the first batch's days: they count while the student was in it, or if they have no batch.
    const first = m.firstOf(p.courseId), none = !m.batchesIn(p.id, p.courseId).length;
    const oldDays = only && only !== first ? [] : [...(held.get(`c:${p.courseId}`) ?? [])];
    const all = new Set(oldDays.filter((d) => d >= p.joined && (none || (first !== undefined && m.onDay(p.id, first, d)))));
    for (const b of only ? [only] : m.batchesIn(p.id, p.courseId)) {
      for (const d of held.get(`b:${b}`) ?? []) if (d >= p.joined && m.onDay(p.id, b, d)) all.add(d);
    }
    const sorted = [...all].sort(), mine = marks.get(p.id);
    days.set(p.id, { held: sorted.length, present: sorted.filter((d) => mine?.get(d) === true).length, absent: sorted.filter((d) => mine?.get(d) === false) });
  }
  // Days the class met: for each course (or the one batch), old days and its batches' days together.
  for (const [key, set] of held) {
    const c = key.startsWith("c:") ? key.slice(2) : batchCourse.get(key.slice(2))!;
    if (only && key.startsWith("c:") && m.firstOf(c) !== only) continue;
    const id = only ?? c;
    classDays.set(id, new Set([...(classDays.get(id) ?? []), ...set]));
  }
  return { days, classDays: new Map([...classDays].map(([c, d]) => [c, d.size])) };
}
