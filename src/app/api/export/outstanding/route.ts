import { sessionFor } from "@/lib/auth";
import { csvResponse, pdfResponse, type Cell } from "@/lib/export";
import { outstanding } from "@/lib/outstanding";
import { readClass } from "@/lib/reports";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate, dateInputValue } from "@/lib/utils";

/** The outstanding fees as a PDF to print or an Excel file, with the phone numbers to call. */
export async function GET(req: Request) {
  const user = await sessionFor("fees");
  if (!user || user.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams, course = q.get("course") ?? "", onlyLate = q.get("late") === "1", pdf = q.get("format") === "pdf";
  const cls = await readClass(course), all = await outstanding(cls.course ?? "", cls.batch), chosen = cls.title ? { title: cls.title } : null;
  const rows = onlyLate ? all.rows.filter((r) => r.late > 0) : all.rows;
  const headers = ["Roll no", "Name", "Course", "Guardian", "Phone", "Months", "Owes (PKR)", "Oldest due", "Days late"];
  const body: Cell[][] = rows.map((r) => [r.roll, r.name, r.course, r.guardian, r.phones.map((p) => p.number).join(", "), r.months.join(", "), r.owes, formatDate(r.oldestDue), r.daysLate]);
  const total = rows.reduce((n, r) => n + r.owes, 0);
  body.push(["TOTAL", "", "", "", "", "", total, "", ""]);
  const name = `outstanding-fees-${dateInputValue(new Date())}`;
  return pdf
    ? pdfResponse(name, {
        title: "Outstanding fees", subtitle: `As of ${formatDate(new Date())}, ${chosen?.title ?? "all courses"}${onlyLate ? ", only late" : ""}`, headers, rows: body,
        summary: [{ label: "Total outstanding", value: formatCurrency(total) }, { label: "Students who owe", value: String(rows.length) }, { label: "Late amount", value: formatCurrency(rows.reduce((n, r) => n + r.late, 0)) }, { label: "Unpaid challans", value: String(rows.reduce((n, r) => n + r.slips, 0)) }],
      })
    : csvResponse(name, [headers, ...body]);
}
