import { MONTHS } from "@/lib/challan";
import { countedIn, monthKey, monthKeyOf } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";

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
  if (p.payPercent) lines.push({ label: "Percentage", how: `${p.payPercent}% of ${formatCurrency(c.fees)} fees received in own courses`, amount: Math.round((c.fees * p.payPercent) / 100) });
  if (p.payPerStudent) {
    const n = p.countAllStudents ? c.activeStudents : c.paidStudents;
    lines.push({ label: "Per student", how: `${count(n, "student")} ${p.countAllStudents ? "in own courses" : "who paid this month"}, ${formatCurrency(p.payPerStudent)} each`, amount: Math.round(n * p.payPerStudent) });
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
    prisma.staff.findMany({ orderBy: { name: "asc" }, include: { teacher: { select: { user: { select: { name: true, phone: true } }, courses: { select: { id: true } } } } } }),
    prisma.teacher.findMany({ where: { staff: null }, select: { id: true, user: { select: { name: true } } } }),
    prisma.challan.findMany({ where: { paidAmount: { gt: 0 }, OR: [{ paidDate: wide }, { paidDate: null, updatedAt: wide }, { feeYear: year, feeMonth: month }] }, select: { paidAmount: true, paidDate: true, updatedAt: true, feeMonth: true, feeYear: true, student: { select: { courseId: true } }, studentId: true } }),
    prisma.expense.findMany({ where: { date: wide }, select: { id: true, amount: true, date: true, category: true } }),
    prisma.student.groupBy({ by: ["courseId"], where: { status: "ACTIVE", courseId: { not: null } }, _count: { _all: true } }),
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
  const fees = challans.filter((c) => countedIn(c) === key);
  facts.collected = fees.reduce((n, c) => n + c.paidAmount, 0);
  const people = staff.filter((s) => s.active && (s.payFixed || s.payPercent || s.payPerStudent || s.payProfit)).map((s) => {
    const courses = new Set(s.teacher?.courses.map((c) => c.id));
    const own = fees.filter((c) => c.student.courseId && courses.has(c.student.courseId));
    const hand = saved.find((d) => d.staffId === s.id);
    return {
      id: null as string | null, staffId: s.id, name: s.teacher?.user.name ?? s.name, job: s.job || (s.teacherId ? "Teacher" : ""), pay: s as Pay,
      classes: { fees: own.reduce((n, c) => n + c.paidAmount, 0), paidStudents: new Set(own.map((c) => c.studentId)).size, activeStudents: active.filter((g) => courses.has(g.courseId ?? "")).reduce((n, g) => n + g._count._all, 0) },
      hand: hand ? { bonus: hand.bonus, advance: hand.advance, deduction: hand.deduction } : none, note: hand?.note ?? null, paid: 0, paidAt: null as Date | null,
    };
  });
  const noPay = [...teachers.map((t) => t.user.name), ...staff.filter((s) => s.active && !(s.payFixed || s.payPercent || s.payPerStudent || s.payProfit)).map((s) => s.teacher?.user.name ?? s.name)];
  return { ...base, approvedAt: null, approvedBy: null, rows: workOut(people, facts), noPay };
}

/** How a person is paid, in a few words. */
export function payWords(p: Pay): string {
  return [
    p.payFixed && `${formatCurrency(p.payFixed)} a month`,
    p.payPercent && `${p.payPercent}% of the fees of own courses`,
    p.payPerStudent && `${formatCurrency(p.payPerStudent)} for each ${p.countAllStudents ? "student" : "student who paid"}`,
    p.payProfit && `${p.payProfit}% of the profit`,
  ].filter(Boolean).join(", ");
}
