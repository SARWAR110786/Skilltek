import { forArea, getSession } from "@/lib/auth";
import { pdfLogo } from "@/lib/brand";
import { MONTHS } from "@/lib/challan";
import { slipColour } from "@/lib/challan-slip";
import { readMonth, readYear } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { studentReports } from "@/lib/student-report";
import { studentReportPdf } from "@/lib/student-report-pdf";

/** ?student= the monthly report of one student, or ?course= everybody in the class, a page each. */
export async function GET(req: Request) {
  const user = await getSession();
  if (!user || forArea(user, "students").role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams, year = readYear(q.get("year")), month = readMonth(q.get("month"));
  if (!month) return new Response("Please choose a month.", { status: 400 });
  const [reports, setting] = await Promise.all([studentReports(year, month, { student: q.get("student") || undefined, course: q.get("course") || undefined }, forArea(user, "fees").role === "ADMIN"), prisma.setting.findFirst()]);
  if (!reports.length) return new Response("There is no report for this choice.", { status: 404 });
  const label = `${MONTHS[month - 1]} ${year}`, pdf = await studentReportPdf(reports, label, { name: setting?.instituteName || "Institute", contact: [setting?.address, setting?.phone].filter(Boolean).join(", ") }, slipColour(setting), pdfLogo);
  const name = `report ${label} ${reports.length === 1 ? reports[0].name : `${reports.length} students`}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return new Response(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}.pdf"`, "Cache-Control": "private, no-store" } });
}
