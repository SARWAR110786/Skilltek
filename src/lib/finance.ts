import { prisma } from "@/lib/prisma";
import { MONTHS } from "@/lib/challan";
import { dateInputValue } from "@/lib/utils";

/** Suggested expense categories (an expense can only use one of these). */
export const EXPENSE_CATEGORIES = [
  "Salaries",
  "Rent",
  "Electricity",
  "Gas & Water",
  "Internet & Phone",
  "Stationery & Printing",
  "Equipment",
  "Repairs & Maintenance",
  "Marketing",
  "Transport",
  "Refreshments",
  "Other",
] as const;

export const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Cheque", "Online / Wallet"] as const;

/** "YYYY-MM" of an instant, as a Pakistan calendar month. */
export function monthKeyOf(d: Date): string {
  return dateInputValue(d).slice(0, 7);
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

type Fee = { feeMonth: number | null; feeYear: number | null; paidDate: Date | null; updatedAt: Date };
export const receivedOn = (c: Pick<Fee, "paidDate" | "updatedAt">) => c.paidDate ?? c.updatedAt;

/**
 * The month a received fee belongs to, for the reports and the salaries alike.
 *  - Paid in advance: the fee month. A January fee that comes in December is money of January.
 *  - Paid late: the month it came in. The old month may be closed already, and its salaries approved.
 */
export function countedIn(c: Fee): string {
  const paid = monthKeyOf(receivedOn(c)), fee = c.feeMonth != null && c.feeYear != null ? monthKey(c.feeYear, c.feeMonth) : paid;
  return fee > paid ? fee : paid;
}

/** Start/end instants wide enough to cover every PKT day of a year (with slack). */
function yearWindow(year: number) {
  return {
    gte: new Date(Date.UTC(year - 1, 11, 31)),
    lt: new Date(Date.UTC(year + 1, 0, 2)),
  };
}

export type MonthRow = {
  month: number; // 1-12
  key: string; // YYYY-MM
  label: string; // "January"
  short: string; // "Jan"
  billed: number; // challans issued for this fee month
  collected: number; // fees counted in this month, see countedIn
  outstanding: number; // unpaid amount of this month's challans
  expenses: number;
  advance: number; // came in during this month, but is counted in a later one
  net: number; // collected - expenses
  challanCount: number;
  paidCount: number;
  expenseCount: number;
};

export type FinanceReport = {
  year: number;
  months: MonthRow[];
  totals: Omit<MonthRow, "month" | "key" | "label" | "short">;
  expensesByCategory: Map<string, Map<string, number>>; // key -> category -> amount
};

/**
 * Income vs expenses for every month of a year.
 *  - Billed / outstanding use the challan's fee month (falls back to issue date).
 *  - Collected uses the fee month for fees paid in advance, otherwise the date of the payment (see countedIn).
 *  - Expenses use the expense date.
 */
export async function buildFinanceReport(year: number): Promise<FinanceReport> {
  const window = yearWindow(year);
  const [challans, paid, expenses] = await Promise.all([
    prisma.challan.findMany({
      where: {
        OR: [{ feeYear: year }, { feeYear: null, createdAt: window }],
      },
      select: {
        amount: true,
        paidAmount: true,
        status: true,
        feeMonth: true,
        feeYear: true,
        createdAt: true,
      },
    }),
    prisma.challan.findMany({
      where: {
        paidAmount: { gt: 0 },
        OR: [{ paidDate: window }, { paidDate: null, updatedAt: window }, { feeYear: year }],
      },
      select: { paidAmount: true, paidDate: true, updatedAt: true, feeMonth: true, feeYear: true },
    }),
    prisma.expense.findMany({
      where: { date: window },
      select: { amount: true, date: true, category: true },
    }),
  ]);

  const months: MonthRow[] = MONTHS.map((label, i) => ({
    month: i + 1,
    key: monthKey(year, i + 1),
    label,
    short: label.slice(0, 3),
    billed: 0,
    collected: 0,
    outstanding: 0,
    expenses: 0,
    advance: 0,
    net: 0,
    challanCount: 0,
    paidCount: 0,
    expenseCount: 0,
  }));
  const byKey = new Map(months.map((m) => [m.key, m]));
  const expensesByCategory = new Map<string, Map<string, number>>();

  for (const c of challans) {
    const key =
      c.feeMonth != null && c.feeYear != null
        ? monthKey(c.feeYear, c.feeMonth)
        : monthKeyOf(c.createdAt);
    const row = byKey.get(key);
    if (!row) continue;
    row.billed += c.amount;
    row.challanCount += 1;
    if (c.status !== "PAID") row.outstanding += Math.max(0, c.amount - c.paidAmount);
  }

  for (const c of paid) {
    const counted = countedIn(c), came = monthKeyOf(receivedOn(c));
    if (counted !== came) { const early = byKey.get(came); if (early) early.advance += c.paidAmount; }
    const row = byKey.get(counted);
    if (!row) continue;
    row.collected += c.paidAmount;
    row.paidCount += 1;
  }

  for (const e of expenses) {
    const key = monthKeyOf(e.date);
    const row = byKey.get(key);
    if (!row) continue;
    row.expenses += e.amount;
    row.expenseCount += 1;
    const cats = expensesByCategory.get(key) ?? new Map<string, number>();
    cats.set(e.category, (cats.get(e.category) ?? 0) + e.amount);
    expensesByCategory.set(key, cats);
  }

  const round = (n: number) => Math.round(n * 100) / 100;
  const totals = {
    billed: 0,
    collected: 0,
    outstanding: 0,
    expenses: 0,
    advance: 0,
    net: 0,
    challanCount: 0,
    paidCount: 0,
    expenseCount: 0,
  };
  for (const m of months) {
    m.billed = round(m.billed);
    m.collected = round(m.collected);
    m.outstanding = round(m.outstanding);
    m.expenses = round(m.expenses);
    m.net = round(m.collected - m.expenses);
    totals.billed += m.billed;
    totals.collected += m.collected;
    totals.outstanding += m.outstanding;
    totals.expenses += m.expenses;
    totals.challanCount += m.challanCount;
    totals.paidCount += m.paidCount;
    totals.expenseCount += m.expenseCount;
  }
  totals.billed = round(totals.billed);
  totals.collected = round(totals.collected);
  totals.outstanding = round(totals.outstanding);
  totals.expenses = round(totals.expenses);
  totals.net = round(totals.collected - totals.expenses);

  return { year, months, totals, expensesByCategory };
}

/** Year from a query string, defaulting to the current PKT year. */
export function readYear(value: string | null | undefined): number {
  const n = Number(value);
  if (Number.isInteger(n) && n >= 2000 && n <= 2100) return n;
  return Number(dateInputValue().slice(0, 4));
}

/** Month (1-12) from a query string, or null. */
export function readMonth(value: string | null | undefined): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
}

/** First year shown in finance filters. */
export const FIRST_FINANCE_YEAR = 2026;

/** 2026, 2027, … up to at least 2030 (and always next year). */
export function financeYears(extra?: number): number[] {
  const nowYear = Number(dateInputValue().slice(0, 4));
  const last = Math.max(2030, nowYear + 1, extra ?? 0);
  const first = Math.min(FIRST_FINANCE_YEAR, extra ?? FIRST_FINANCE_YEAR);
  const out: number[] = [];
  for (let y = first; y <= last; y++) out.push(y);
  return out;
}

/** Line-by-line money in and out for one month. */
export async function buildMonthDetail(year: number, month: number) {
  const key = monthKey(year, month);
  const window = {
    gte: new Date(Date.UTC(year, month - 1, 1) - 86400000),
    lt: new Date(Date.UTC(year, month, 1) + 86400000),
  };
  const [paid, expenses] = await Promise.all([
    prisma.challan.findMany({
      where: {
        paidAmount: { gt: 0 },
        OR: [{ paidDate: window }, { paidDate: null, updatedAt: window }, { feeYear: year, feeMonth: month }],
      },
      select: {
        id: true,
        feeMonth: true,
        feeYear: true,
        challanNo: true,
        title: true,
        paidAmount: true,
        paidDate: true,
        updatedAt: true,
        paymentMethod: true,
        student: {
          select: {
            admissionNo: true,
            user: { select: { name: true } },
            course: { select: { title: true } },
          },
        },
      },
    }),
    prisma.expense.findMany({ where: { date: window } }),
  ]);

  const payments = paid
    .map((c) => ({ ...c, receivedOn: receivedOn(c), advance: monthKeyOf(receivedOn(c)) !== key }))
    .filter((c) => countedIn(c) === key)
    .sort((a, b) => a.receivedOn.getTime() - b.receivedOn.getTime());
  const spent = expenses
    .filter((e) => monthKeyOf(e.date) === key)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  return { payments, expenses: spent };
}
