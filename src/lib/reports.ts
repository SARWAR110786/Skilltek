import { monthKey, monthKeyOf } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { dateInputValue } from "@/lib/utils";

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

export async function monthReport(year: number, month: number, want: { course?: string; kinds: (WorkKind | "attendance")[] }): Promise<MonthReport> {
  const key = monthKey(year, month), around = { gte: new Date(Date.UTC(year, month - 1, 1) - 86400000), lt: new Date(Date.UTC(year, month, 1) + 86400000) };
  const inMonth = (d: Date) => monthKeyOf(d) === key, today = dateInputValue(), course = want.course ? { courseId: want.course } : {}, need = (k: WorkKind | "attendance") => want.kinds.includes(k);
  const [students, assignments, assessments, quizzes, attendance] = await Promise.all([
    prisma.student.findMany({
      where: { status: "ACTIVE", exitReason: null, user: { status: "ACTIVE" }, courseId: want.course ? want.course : { not: null } },
      select: { id: true, admissionNo: true, admissionDate: true, guardianName: true, courseId: true, user: { select: { name: true } }, course: { select: { title: true } } }, orderBy: { admissionNo: "asc" },
    }),
    need("assignments") ? prisma.assignment.findMany({ where: { ...course, OR: [{ dueDate: around }, { dueDate: null, createdAt: around }] }, select: { id: true, title: true, courseId: true, marks: true, status: true, dueDate: true, createdAt: true, course: { select: { title: true } }, submissions: { select: { studentId: true, marksObtained: true } } } }) : [],
    need("assessments") ? prisma.assessment.findMany({ where: { ...course, date: around }, select: { id: true, title: true, courseId: true, totalMarks: true, date: true, course: { select: { title: true } }, marks: { select: { studentId: true, status: true, marks: true } } } }) : [],
    need("quizzes") ? prisma.quiz.findMany({ where: { ...course, OR: [{ attempts: { some: { submittedAt: around } } }, { status: "ASSIGNED", createdAt: around, attempts: { none: {} } }] }, select: { id: true, title: true, courseId: true, totalMarks: true, createdAt: true, course: { select: { title: true } }, attempts: { select: { studentId: true, score: true, total: true, submittedAt: true } } } }) : [],
    need("attendance") ? prisma.attendance.findMany({ where: { date: around, student: want.course ? { courseId: want.course } : undefined }, select: { studentId: true, date: true, status: true } }) : [],
  ]);
  const pupils: Pupil[] = students.map((s) => ({ id: s.id, name: s.user.name, roll: s.admissionNo, father: s.guardianName ?? "", courseId: s.courseId!, course: s.course?.title ?? "", joined: dateInputValue(s.admissionDate) }));
  const inCourse = Map.groupBy(pupils, (p) => p.courseId), cap = (v: number, top: number) => Math.max(0, Math.min(top, v)), work: Work[] = [];

  for (const a of assignments) {
    const when = a.dueDate ?? a.createdAt; if (!inMonth(when) || (a.status !== "ASSIGNED" && !a.submissions.length)) continue;
    const day = dateInputValue(when), subs = new Map(a.submissions.map((s) => [s.studentId, s.marksObtained])), results = new Map<string, Result>();
    for (const p of inCourse.get(a.courseId) ?? []) {
      if (subs.has(p.id)) { const m = subs.get(p.id); results.set(p.id, m == null ? { state: "waiting", marks: null } : { state: "marked", marks: cap(m, a.marks) }); }
      else if (day >= p.joined) results.set(p.id, { state: a.dueDate && day >= today ? "open" : "missing", marks: null });
    }
    work.push({ id: a.id, kind: "assignments", title: a.title, courseId: a.courseId, course: a.course.title, day, total: a.marks, counts: a.marks > 0 && a.submissions.some((s) => s.marksObtained != null), results });
  }
  for (const a of assessments) {
    if (!inMonth(a.date)) continue;
    const results = new Map<string, Result>(), known = new Set((inCourse.get(a.courseId) ?? []).map((p) => p.id));
    for (const m of a.marks) if (known.has(m.studentId)) results.set(m.studentId, m.status === "MARKED" ? { state: "marked", marks: cap(m.marks ?? 0, a.totalMarks) } : { state: m.status === "ABSENT" ? "absent" : "missing", marks: null });
    work.push({ id: a.id, kind: "assessments", title: a.title, courseId: a.courseId, course: a.course.title, day: dateInputValue(a.date), total: a.totalMarks, counts: a.totalMarks > 0 && a.marks.length > 0, results });
  }
  for (const q of quizzes) {
    const first = q.attempts.length ? new Date(Math.min(...q.attempts.map((t) => t.submittedAt.getTime()))) : q.createdAt; if (!inMonth(first)) continue;
    const day = dateInputValue(first), total = Math.max(q.totalMarks, ...q.attempts.map((t) => t.total)), scores = new Map(q.attempts.map((t) => [t.studentId, t.score])), results = new Map<string, Result>();
    for (const p of inCourse.get(q.courseId) ?? []) { const s = scores.get(p.id); if (s !== undefined) results.set(p.id, { state: "marked", marks: cap(s, total) }); else if (day >= p.joined) results.set(p.id, { state: "missing", marks: null }); }
    work.push({ id: q.id, kind: "quizzes", title: q.title, courseId: q.courseId, course: q.course.title, day, total, counts: total > 0 && q.attempts.length > 0, results });
  }
  work.sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));

  const held = new Map<string, Set<string>>(), marks = new Map<string, Map<string, boolean>>(), of = new Map(pupils.map((p) => [p.id, p.courseId]));
  for (const r of attendance) {
    const c = of.get(r.studentId); if (!c || !inMonth(r.date)) continue;
    const d = dateInputValue(r.date); held.set(c, (held.get(c) ?? new Set()).add(d)); marks.set(r.studentId, (marks.get(r.studentId) ?? new Map()).set(d, r.status === "PRESENT"));
  }
  const days = new Map<string, Days>();
  for (const p of pupils) {
    const all = [...(held.get(p.courseId) ?? [])].filter((d) => d >= p.joined).sort(), mine = marks.get(p.id);
    days.set(p.id, { held: all.length, present: all.filter((d) => mine?.get(d) === true).length, absent: all.filter((d) => mine?.get(d) === false) });
  }
  return { pupils, work, days, classDays: new Map([...held].map(([c, d]) => [c, d.size])) };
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
