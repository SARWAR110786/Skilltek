import { monthKey, monthKeyOf } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { dateInputValue } from "@/lib/utils";
import { attendanceDays, batchMonth, workFor } from "@/lib/batch-month";
import { OPEN_COURSE } from "@/lib/batches";

/**
 * What every student did in one month. The percentages follow the same rules as the Performance page (lib/performance.ts):
 * work that was not done counts as 0, work that waits for marks is left out, and nothing before the joining date counts.
 */
export type WorkKind = "assignments" | "assessments" | "quizzes";
/** open: the due date is still to come. blank: the teacher wrote nothing for this student. */
export type State = "marked" | "waiting" | "missing" | "absent" | "open";
export type Result = { state: State; marks: number | null };
export type Work = { id: string; kind: WorkKind; title: string; courseId: string; course: string; day: string; total: number; counts: boolean; results: Map<string, Result> };
export type Pupil = { id: string; name: string; roll: string; father: string; courseId: string; course: string; joined: string };
export type Days = { held: number; present: number; absent: string[] };
export type MonthReport = { pupils: Pupil[]; work: Work[]; days: Map<string, Days>; classDays: Map<string, number> };

const pct = (got: number, of: number) => (of > 0 ? Math.round((got / of) * 1000) / 10 : null);

/** The classes to pick in reports: each course, and for a course with more batches also each batch. */
export async function reportClasses() {
  const all = await prisma.course.findMany({ where: OPEN_COURSE, select: { id: true, title: true, batches: { select: { id: true, name: true }, orderBy: { createdAt: "asc" } } }, orderBy: { title: "asc" } });
  return all.flatMap((c) => (c.batches.length > 1 ? [{ id: c.id, title: `${c.title}, all batches` }, ...c.batches.map((b) => ({ id: b.id, title: `${c.title}, ${b.name}` }))] : [{ id: c.id, title: c.title }]));
}

/** A class from the address: one batch (when its course has more than one) or a course. With its name. */
export async function readClass(id: string | null | undefined): Promise<{ course?: string; batch?: string; title: string | null }> {
  if (!id) return { title: null };
  const b = await prisma.batch.findUnique({ where: { id }, select: { id: true, name: true, courseId: true, course: { select: { title: true, _count: { select: { batches: true } } } } } });
  if (b) return b.course._count.batches > 1 ? { course: b.courseId, batch: b.id, title: `${b.course.title}, ${b.name}` } : { course: b.courseId, title: b.course.title };
  const c = await prisma.course.findUnique({ where: { id }, select: { id: true, title: true } });
  return c ? { course: c.id, title: c.title } : { course: id, title: null };
}

export async function monthReport(year: number, month: number, want: { course?: string; batch?: string; kinds: (WorkKind | "attendance")[] }): Promise<MonthReport> {
  const key = monthKey(year, month), around = { gte: new Date(Date.UTC(year, month - 1, 1) - 86400000), lt: new Date(Date.UTC(year, month, 1) + 86400000) };
  const inMonth = (d: Date) => monthKeyOf(d) === key, today = dateInputValue(), need = (k: WorkKind | "attendance") => want.kinds.includes(k);
  // One batch: its students and its work (and work for all batches of its course). One course: everything of the course.
  const one = want.batch ? await prisma.batch.findUnique({ where: { id: want.batch }, select: { id: true, courseId: true, course: { select: { title: true } } } }) : null;
  const courseId = one?.courseId ?? want.course;
  const course = one ? { OR: [{ batchId: one.id }, { batchId: null, courseId: one.courseId }] } : courseId ? { courseId } : {};
  const live = { status: "ACTIVE" as const, exitReason: null, user: { status: "ACTIVE" as const } };
  const label = { select: { title: true, _count: { select: { batches: true } } } }, batchName = { select: { name: true } };
  const [students, assignments, assessments, quizzes, attendance] = await Promise.all([
    prisma.student.findMany({
      where: one ? { ...live, batches: { some: { batchId: one.id, joinedAt: { lt: around.lt }, OR: [{ leftAt: null }, { leftAt: { gt: around.gte } }] } } } : { ...live, courseId: courseId ? courseId : { not: null } },
      select: { id: true, admissionNo: true, admissionDate: true, guardianName: true, courseId: true, user: { select: { name: true } }, course: { select: { title: true } } }, orderBy: { admissionNo: "asc" },
    }),
    need("assignments") ? prisma.assignment.findMany({ where: { AND: [course, { OR: [{ dueDate: around }, { dueDate: null, createdAt: around }] }] }, select: { id: true, title: true, courseId: true, batchId: true, marks: true, status: true, dueDate: true, createdAt: true, course: label, batch: batchName, submissions: { select: { studentId: true, marksObtained: true } } } }) : [],
    need("assessments") ? prisma.assessment.findMany({ where: { ...course, date: around }, select: { id: true, title: true, courseId: true, batchId: true, totalMarks: true, date: true, course: label, batch: batchName, marks: { select: { studentId: true, status: true, marks: true } } } }) : [],
    need("quizzes") ? prisma.quiz.findMany({ where: { AND: [course, { OR: [{ attempts: { some: { submittedAt: around } } }, { status: "ASSIGNED", createdAt: around, attempts: { none: {} } }] }] }, select: { id: true, title: true, courseId: true, batchId: true, totalMarks: true, createdAt: true, course: label, batch: batchName, attempts: { select: { studentId: true, score: true, total: true, submittedAt: true } } } }) : [],
    need("attendance")
      ? prisma.attendance.findMany({
          where: { date: around, ...(one ? { OR: [{ batchId: one.id }, { batchId: null, student: { courseId: one.courseId } }] } : courseId ? { student: { courseId } } : {}) },
          select: { studentId: true, batchId: true, date: true, status: true, batch: { select: { courseId: true } } },
        })
      : [],
  ]);
  // In one batch's view everyone is shown in that batch's course.
  const pupils: Pupil[] = students.map((s) => ({ id: s.id, name: s.user.name, roll: s.admissionNo, father: s.guardianName ?? "", courseId: one ? one.courseId : s.courseId!, course: one ? one.course.title : (s.course?.title ?? ""), joined: dateInputValue(s.admissionDate) }));
  const m = await batchMonth(pupils.map((p) => p.id), around.gte, around.lt);
  const forWork = (w: { batchId: string | null; courseId: string }) => pupils.filter((p) => workFor(w, p, m));
  // A batch's work can be missed only on a day the student was in that batch.
  const owes = (w: { batchId: string | null }, p: Pupil, day: string) => day >= p.joined && (!w.batchId || m.onDay(p.id, w.batchId, day));
  const title = (w: { course: { title: string; _count: { batches: number } }; batch: { name: string } | null }) => (w.batch && w.course._count.batches > 1 ? `${w.course.title}, ${w.batch.name}` : w.course.title);
  const cap = (v: number, top: number) => Math.max(0, Math.min(top, v)), work: Work[] = [];

  for (const a of assignments) {
    const when = a.dueDate ?? a.createdAt; if (!inMonth(when) || (a.status !== "ASSIGNED" && !a.submissions.length)) continue;
    const day = dateInputValue(when), subs = new Map(a.submissions.map((s) => [s.studentId, s.marksObtained])), results = new Map<string, Result>();
    for (const p of forWork(a)) {
      if (subs.has(p.id)) { const v = subs.get(p.id); results.set(p.id, v == null ? { state: "waiting", marks: null } : { state: "marked", marks: cap(v, a.marks) }); }
      else if (owes(a, p, day)) results.set(p.id, { state: a.dueDate && day >= today ? "open" : "missing", marks: null });
    }
    work.push({ id: a.id, kind: "assignments", title: a.title, courseId: a.courseId, course: title(a), day, total: a.marks, counts: a.marks > 0 && a.submissions.some((s) => s.marksObtained != null), results });
  }
  for (const a of assessments) {
    if (!inMonth(a.date)) continue;
    const results = new Map<string, Result>(), known = new Set(forWork(a).map((p) => p.id));
    for (const v of a.marks) if (known.has(v.studentId)) results.set(v.studentId, v.status === "MARKED" ? { state: "marked", marks: cap(v.marks ?? 0, a.totalMarks) } : { state: v.status === "ABSENT" ? "absent" : "missing", marks: null });
    work.push({ id: a.id, kind: "assessments", title: a.title, courseId: a.courseId, course: title(a), day: dateInputValue(a.date), total: a.totalMarks, counts: a.totalMarks > 0 && a.marks.length > 0, results });
  }
  for (const q of quizzes) {
    const first = q.attempts.length ? new Date(Math.min(...q.attempts.map((t) => t.submittedAt.getTime()))) : q.createdAt; if (!inMonth(first)) continue;
    const day = dateInputValue(first), total = Math.max(q.totalMarks, ...q.attempts.map((t) => t.total)), scores = new Map(q.attempts.map((t) => [t.studentId, t.score])), results = new Map<string, Result>();
    for (const p of forWork(q)) { const v = scores.get(p.id); if (v !== undefined) results.set(p.id, { state: "marked", marks: cap(v, total) }); else if (owes(q, p, day)) results.set(p.id, { state: "missing", marks: null }); }
    work.push({ id: q.id, kind: "quizzes", title: q.title, courseId: q.courseId, course: title(q), day, total, counts: total > 0 && q.attempts.length > 0, results });
  }
  work.sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));

  const rows = attendance.filter((r) => inMonth(r.date)).map((r) => ({ studentId: r.studentId, batchId: r.batchId, day: dateInputValue(r.date), present: r.status === "PRESENT" }));
  const batchCourse = new Map(attendance.filter((r) => r.batch).map((r) => [r.batchId!, r.batch!.courseId]));
  const { days, classDays } = attendanceDays(pupils, rows, m, batchCourse, one?.id);
  return { pupils, work, days, classDays };
}

export type Sum = { given: number; done: number; missing: number; percent: number | null };
/** The work of one student, added together. */
export function sumOf(work: Work[], pupil: string): Sum {
  let given = 0, done = 0, missing = 0, got = 0, of = 0;
  for (const w of work) {
    const r = w.results.get(pupil); if (!r) continue;
    given++; if (r.state === "marked" || r.state === "waiting") done++; if (r.state === "missing" || r.state === "absent") missing++;
    if (w.counts && r.state !== "waiting") { of += w.total; got += r.marks ?? 0; }
  }
  return { given, done, missing, percent: pct(got, of) };
}
/** One piece of work: who did it, and the average of the marks that are given. */
export function workSum(w: Work) {
  const all = [...w.results.values()], marked = all.filter((r) => r.state === "marked");
  return { of: all.length, done: all.filter((r) => r.state === "marked" || r.state === "waiting").length, missing: all.filter((r) => r.state === "missing" || r.state === "absent").length, waiting: all.filter((r) => r.state === "waiting").length, average: pct(marked.reduce((n, r) => n + (r.marks ?? 0), 0), marked.length * w.total) };
}
export const daysPercent = (d: Days) => pct(d.present, d.held);

export const WORDS: Record<WorkKind, { title: string; one: string; done: string; missing: string }> = {
  assignments: { title: "Assignments", one: "Assignment", done: "Submitted", missing: "Not submitted" },
  assessments: { title: "Assessments", one: "Assessment", done: "Present", missing: "Absent or not submitted" },
  quizzes: { title: "Quizzes", one: "Quiz", done: "Attempted", missing: "Not attempted" },
};
export const isWorkKind = (k: string): k is WorkKind => Object.hasOwn(WORDS, k);
export function resultText(w: Work, r: Result | undefined): string {
  if (!r) return "";
  if (r.state === "marked") return `${+(r.marks ?? 0).toFixed(1)} / ${+w.total.toFixed(1)}`;
  return r.state === "waiting" ? "Waiting for marks" : r.state === "absent" ? "Absent" : r.state === "open" ? "Not due yet" : w.kind === "quizzes" ? "Not attempted" : "Not submitted";
}
export const percentText = (v: number | null) => (v == null ? "-" : `${v}%`);
