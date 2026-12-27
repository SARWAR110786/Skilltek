import { csvResponse, getExportAuth, pdfResponse, type Cell } from "@/lib/export";
import { readMonth, readYear } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { payWords, salariesOf, type Pay } from "@/lib/salary";
import { formatCurrency, formatDate } from "@/lib/utils";

/** One month of salaries: how each is set, the salary, what is paid and what is left. */
export async function GET(req: Request) {
  const user = await getExportAuth("money");
  if (!user || user.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams, year = readYear(q.get("year")), month = readMonth(q.get("month"));
  if (!month) return new Response("Please choose a month.", { status: 400 });
  const [m, staff] = await Promise.all([salariesOf(year, month), prisma.staff.findMany({ select: { id: true, payFixed: true, payPercent: true, payPerStudent: true, payProfit: true, countAllStudents: true } })]);
  const how = new Map(staff.map((s) => [s.id, payWords(s as Pay)]));
  const status = (net: number, paid: number) => (net <= 0 ? "Nothing to pay" : paid >= net - 0.5 ? "Paid" : paid > 0 ? "Part paid" : "Not paid");
  const headers = ["Name", "Job", "How pay is set", "Bonus", "Deduction", "Advance", "Salary", "Paid", "Left", "Status"];
  const rows: Cell[][] = m.rows.map((r) => [r.name, r.job, how.get(r.staffId) || "Not set", r.hand.bonus, r.hand.deduction, r.hand.advance, r.net, r.paid, Math.max(0, r.net - r.paid), status(r.net, r.paid)]);
  const total = m.rows.reduce((n, r) => n + r.net, 0), paid = m.rows.reduce((n, r) => n + r.paid, 0);
  rows.push(["TOTAL", "", "", "", "", "", total, paid, Math.max(0, total - paid), ""]);
  const name = `salary-report-${m.key}`;
  if (q.get("format") !== "pdf") return csvResponse(name, [headers, ...rows]);
  return pdfResponse(name, {
    title: "Salary report", subtitle: `${m.label}, ${m.approvedAt ? `approved on ${formatDate(m.approvedAt)}` : "not approved yet"}`, headers, rows,
    summary: [{ label: "Total salaries", value: formatCurrency(total) }, { label: "Paid", value: formatCurrency(paid) }, { label: "Left to pay", value: formatCurrency(Math.max(0, total - paid)) }, { label: "People", value: String(m.rows.length) }],
  });
}
