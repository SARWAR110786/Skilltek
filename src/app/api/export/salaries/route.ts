import { MONTHS } from "@/lib/challan";
import { csvResponse, getExportAuth, type Cell } from "@/lib/export";
import { readYear } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import type { Line } from "@/lib/salary";
import { formatDate } from "@/lib/utils";

/** All approved salaries of a year, or of every year with ?year=all. Only for the office. */
export async function GET(req: Request) {
  const user = await getExportAuth("money");
  if (!user || user.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const asked = new URL(req.url).searchParams.get("year");
  const year = asked === "all" ? null : readYear(asked);
  const rows = await prisma.salary.findMany({ where: { approvedAt: { not: null }, ...(year ? { year } : {}) }, orderBy: [{ year: "asc" }, { month: "asc" }, { name: "asc" }] });
  const head = ["Month", "Name", "Job", "How it was worked out", "Earned", "Bonus", "Deduction", "Advance", "To pay", "Paid", "Paid on", "Note"];
  const body: Cell[][] = rows.map((s) => [`${MONTHS[s.month - 1]} ${s.year}`, s.name, s.job, ((s.lines ?? []) as Line[]).map((l) => `${l.label}: ${l.how} = ${l.amount}`).join("; "), s.earned, s.bonus, s.deduction, s.advance, s.net, s.paid, s.paidAt ? formatDate(s.paidAt) : "", s.note]);
  return csvResponse(`salaries-${year ?? "all"}`, [head, ...body]);
}
