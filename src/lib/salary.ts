import { MONTHS } from "@/lib/challan";
import { countedIn, monthKey, monthKeyOf } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { dateInputValue, formatCurrency } from "@/lib/utils";
import { firstBatches, homeBatches } from "@/lib/batches";

export type Line = { label: string; how: string; amount: number };
export type Pay = { payFixed: number | null; payPercent: number | null; payPerStudent: number | null; payProfit: number | null; countAllStudents: boolean };
export type Facts = { collected: number; expenses: number };
/** The fees and students of the courses one teacher teaches. */
export type Classes = { fees: number; paidStudents: number; activeStudents: number };
export type Hand = { bonus: number; advance: number; deduction: number };

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Everything except a share of the profit. */
export function ownLines(p: Pay, c: Classes): Line[] {
  const lines: Line[] = [];
  if (p.payFixed) lines.push({ label: "Full salary", how: "Fixed every month", amount: Math.round(p.payFixed) });
  if (p.payPercent) lines.push({ label: "Percentage", how: `${p.payPercent}% of ${formatCurrency(c.fees)} fees received in own classes`, amount: Math.round((c.fees * p.payPercent) / 100) });
  if (p.payPerStudent) {
    const n = p.countAllStudents ? c.activeStudents : c.paidStudents;
    lines.push({ label: "Per student", how: `${count(n, "student")} ${p.countAllStudents ? "in own classes" : "who paid this month"}, ${formatCurrency(p.payPerStudent)} each`, amount: Math.round(n * p.payPerStudent) });
  }
  return lines;
}

/** Works out one month. The profit is what is left of the fees after the expenses and all other salaries, and never below zero. */
export function workOut<T extends { pay: Pay; classes: Classes; hand: Hand }>(people: T[], facts: Facts) {
  const first = people.map((p) => ownLines(p.pay, p.classes));
  const others = first.reduce((n, lines, i) => n + lines.reduce((m, l) => m + l.amount, 0) + people[i].hand.bonus - people[i].hand.deduction, 0);
  const profit = Math.max(0, facts.collected - facts.expenses - others);
  return people.map((p, i) => {
    const lines = p.pay.payProfit ? [...first[i], { label: "Profit share", how: `${p.pay.payProfit}% of ${formatCurrency(profit)} profit`, amount: Math.round((profit * p.pay.payProfit) / 100) }] : first[i];
    const earned = lines.reduce((n, l) => n + l.amount, 0);
    return { ...p, lines, earned, net: earned + p.hand.bonus - p.hand.deduction - p.hand.advance };
  });
}

const none: Hand = { bonus: 0, advance: 0, deduction: 0 };

/** The salaries of one month: fixed when approved, otherwise worked out from today's records. */
export async function salariesOf(year: number, month: number) {
  const key = monthKey(year, month);
  // A little wider than the month; the exact day is decided in Pakistan time below.
  const wide = { gte: new Date(Date.UTC(year, month - 1, 0)), lt: new Date(Date.UTC(year, month, 2)) };
  const [saved, staff, teachers, challans, expenses, active, made] = await Promise.all([
    prisma.salary.findMany({ where: { year, month } }),
    prisma.staff.findMany({ orderBy: { name: "asc" }, include: { teacher: { select: { user: { select: { name: true, phone: true } } } } } }),
    prisma.teacher.findMany({ where: { staff: null }, select: { id: true, user: { select: { name: true } } } }),
    prisma.challan.findMany({ where: { paidAmount: { gt: 0 }, OR: [{ paidDate: wide }, { paidDate: null, updatedAt: wide }, { feeYear: year, feeMonth: month }] }, select: { paidAmount: true, paidDate: true, updatedAt: true, feeMonth: true, feeYear: true, batchId: true, student: { select: { courseId: true } }, studentId: true } }),
    prisma.expense.findMany({ where: { date: wide }, select: { id: true, amount: true, date: true, category: true } }),
    prisma.student.findMany({ where: { status: "ACTIVE", courseId: { not: null } }, select: { id: true } }),
    prisma.salaryMonth.findUnique({ where: { key } }),
  ]);
  const approved = saved.filter((s) => s.approvedAt);
  const spent = expenses.filter((e) => monthKeyOf(e.date) === key && e.id !== made?.expenseId);
  const facts = { collected: 0, expenses: spent.reduce((n, e) => n + e.amount, 0) };
  const byHand = spent.filter((e) => e.category === "Salaries").reduce((n, e) => n + e.amount, 0);
  const base = { year, month, label: `${MONTHS[month - 1]} ${year}`, key, byHand };

  if (approved.length) {
    const rows = approved.map((s) => ({ id: s.id, staffId: s.staffId, name: s.name ?? "", job: s.job ?? "", lines: (s.lines ?? []) as Line[], earned: s.earned ?? 0, net: s.net ?? 0, hand: { bonus: s.bonus, advance: s.advance, deduction: s.deduction }, note: s.note, paid: s.paid, paidAt: s.paidAt })).sort((a, b) => a.name.localeCompare(b.name));
    return { ...base, approvedAt: approved[0].approvedAt, approvedBy: approved[0].approvedBy, rows, noPay: [] as string[] };
  }
  // Old challans have no batch: they go by the student's course, as before batches.
  const fees = challans.filter((c) => countedIn(c) === key).map((c) => ({ ...c, courseId: c.student.courseId }));
  facts.collected = fees.reduce((n, c) => n + c.paidAmount, 0);
  const t = await teachersOfFees(fees, active.map((a) => a.id));
  const people = staff.filter((s) => s.active && (s.payFixed || s.payPercent || s.payPerStudent || s.payProfit)).map((s) => {
    // A fee belongs to the batch on its challan, and so to that batch's teacher on the day it was paid.
    const own = s.teacherId ? fees.filter((c) => t.teacherOf(c) === s.teacherId) : [];
    const hand = saved.find((d) => d.staffId === s.id);
    return {
      id: null as string | null, staffId: s.id, name: s.teacher?.user.name ?? s.name, job: s.job || (s.teacherId ? "Teacher" : ""), pay: s as Pay,
      classes: { fees: own.reduce((n, c) => n + c.paidAmount, 0), paidStudents: new Set(own.map((c) => c.studentId)).size, activeStudents: s.teacherId ? t.studentsOf(s.teacherId) : 0 },
      hand: hand ? { bonus: hand.bonus, advance: hand.advance, deduction: hand.deduction } : none, note: hand?.note ?? null, paid: 0, paidAt: null as Date | null,
    };
  });
  const noPay = [...teachers.map((t) => t.user.name), ...staff.filter((s) => s.active && !(s.payFixed || s.payPercent || s.payPerStudent || s.payProfit)).map((s) => s.teacher?.user.name ?? s.name)];
  return { ...base, approvedAt: null, approvedBy: null, rows: workOut(people, facts), noPay };
}

/**
 * Which teacher each fee counts for, and how many active students each teacher has now, by batches.
 * Old challans (no batch) belong to the first batch of the student's course, as before batches.
 */
async function teachersOfFees(fees: { batchId: string | null; courseId: string | null; studentId: string; paidDate: Date | null; updatedAt: Date }[], activeIds: string[]) {
  const [batches, open] = await Promise.all([
    prisma.batch.findMany({ select: { id: true, courseId: true, createdAt: true, teachers: { select: { teacherId: true, fromDate: true, toDate: true } } } }),
    prisma.batchStudent.findMany({ where: { leftAt: null, studentId: { in: activeIds } }, select: { studentId: true, batchId: true } }),
  ]);
  const home = await homeBatches(activeIds);
  const byId = new Map(batches.map((b) => [b.id, b])), first = firstBatches(batches);
  // Old challans (no batch) are from before batches: they stay with the course's first batch and its teacher.
  const batchOf = (f: (typeof fees)[number]) => f.batchId ?? (f.courseId ? first.get(f.courseId) : undefined);
  // The teacher of the batch on the day the fee was paid.
  const teacherOn = (batchId: string | undefined, day: string) => {
    const b = batchId ? byId.get(batchId) : undefined;
    if (!b) return null;
    // The latest start that covers the day wins.
    const then = [...b.teachers].sort((x, y) => y.fromDate.getTime() - x.fromDate.getTime()).find((x) => dateInputValue(x.fromDate) <= day && (!x.toDate || day < dateInputValue(x.toDate)));
    if (then) return then.teacherId;
    // Before the first teacher was set: that first teacher (the course's teacher from before batches); else today's.
    const earliest = [...b.teachers].sort((x, y) => x.fromDate.getTime() - y.fromDate.getTime())[0];
    return (earliest && day < dateInputValue(earliest.fromDate) ? earliest : b.teachers.find((x) => !x.toDate))?.teacherId ?? null;
  };
  const current = (teacherId: string) => new Set(batches.filter((b) => b.teachers.some((x) => !x.toDate && x.teacherId === teacherId)).map((b) => b.id));
  return {
    teacherOf: (f: (typeof fees)[number]) => teacherOn(batchOf(f), dateInputValue(f.paidDate ?? f.updatedAt)),
    /** Active students in the teacher's batches now: their own course's batch, or another batch they joined. */
    studentsOf: (teacherId: string) => {
      const mine = current(teacherId), ids = new Set<string>();
      for (const id of activeIds) if (mine.has(home.get(id) ?? "")) ids.add(id);
      for (const m of open) if (mine.has(m.batchId)) ids.add(m.studentId);
      return ids.size;
    },
  };
}

/** How a person is paid, in a few words. */
export function payWords(p: Pay): string {
  return [
    p.payFixed && `${formatCurrency(p.payFixed)} a month`,
    p.payPercent && `${p.payPercent}% of the fees of own classes`,
    p.payPerStudent && `${formatCurrency(p.payPerStudent)} for each ${p.countAllStudents ? "student" : "student who paid"}`,
    p.payProfit && `${p.payProfit}% of the profit`,
  ].filter(Boolean).join(", ");
}
