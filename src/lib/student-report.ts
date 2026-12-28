import { payableAmount } from "@/lib/challan";
import { monthlyPerformance } from "@/lib/performance";
import { prisma } from "@/lib/prisma";
import { daysPercent, monthReport, readClass, resultText, sumOf, WORDS, type Pupil } from "@/lib/reports";
import { formatCurrency, formatDate, parseDateInput } from "@/lib/utils";

export type StudentReport = Pupil & {
  parts: { name: string; percent: number | null; note: string }[]; overall: number | null; place: string;
  absent: string[]; work: { day: string; title: string; kind: string; result: string; low: boolean }[]; fees: string | null;
};

/** The report of one student, or of everybody in a class. With `fees` it also has the fee of the month. */
export async function studentReports(year: number, month: number, who: { student?: string; course?: string; batch?: string }, fees: boolean): Promise<StudentReport[]> {
  const only = who.student ? await prisma.student.findUnique({ where: { id: who.student }, select: { courseId: true } }) : null;
  // The class may be one batch (from the report filter or the PDF address).
  const cls = who.student || who.batch ? { course: who.course, batch: who.batch } : await readClass(who.course);
  const course = who.student ? only?.courseId : cls.course, batch = who.student ? undefined : cls.batch;
  if (who.student && !course) return [];
  const [m, ranked, challans] = await Promise.all([
    monthReport(year, month, { course: course ?? undefined, batch, kinds: ["attendance", "assignments", "assessments", "quizzes"] }), monthlyPerformance(year, month),
    fees ? prisma.challan.findMany({ where: { feeYear: year, feeMonth: month, ...(who.student ? { studentId: who.student } : batch ? { OR: [{ batchId: batch }, { batchId: null, student: { courseId: course } }] } : course ? { student: { courseId: course } } : {}) } }) : [],
  ]);
  return m.pupils.filter((p) => !who.student || p.id === who.student).map((p) => {
    const d = m.days.get(p.id)!, own = ranked.filter((r) => r.courseId === p.courseId), at = own.findIndex((r) => r.studentId === p.id), mine = m.work.filter((w) => w.results.has(p.id)), bills = challans.filter((c) => c.studentId === p.id);
    const owed = bills.reduce((n, c) => n + (c.status === "PAID" ? 0 : payableAmount(c) - c.paidAmount), 0);
    return {
      ...p, overall: at < 0 ? null : own[at].overall, place: at < 0 ? "" : `${at + 1} of ${own.length} in the class`,
      parts: [
        { name: "Attendance", percent: daysPercent(d), note: d.held ? `${d.present} of ${d.held} days` : "Not taken" },
        ...(["assignments", "assessments", "quizzes"] as const).map((k) => { const s = sumOf(m.work.filter((w) => w.kind === k), p.id); return { name: WORDS[k].title, percent: s.percent, note: s.given ? `${s.done} of ${s.given} done` : "None this month" }; }),
      ],
      absent: d.absent.map((x) => formatDate(parseDateInput(x))),
      work: mine.map((w) => { const r = w.results.get(p.id)!; return { day: formatDate(parseDateInput(w.day)), title: w.title, kind: WORDS[w.kind].one, result: resultText(w, r), low: r.state === "missing" || r.state === "absent" }; }),
      fees: !fees ? null : !bills.length ? "No challan for this month" : owed > 0 ? `${formatCurrency(owed)} not paid` : `Paid, ${formatCurrency(bills.reduce((n, c) => n + c.paidAmount, 0))}`,
    };
  });
}
