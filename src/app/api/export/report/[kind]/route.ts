import { sessionFor } from "@/lib/auth";
import { MONTHS } from "@/lib/challan";
import { csvResponse, pdfResponse, type Cell } from "@/lib/export";
import { monthKey, readMonth, readYear } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { daysPercent, isWorkKind, monthReport, percentText, resultText, sumOf, WORDS } from "@/lib/reports";
import { formatDate, parseDateInput } from "@/lib/utils";

/** The attendance, assignments, assessments or quizzes of a month. The Excel file also has a column for every piece of work. */
export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "attendance" && !isWorkKind(kind)) return new Response("Not found", { status: 404 });
  const user = await sessionFor(kind === "attendance" ? "attendance" : "tests");
  if (!user || user.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams, year = readYear(q.get("year")), month = readMonth(q.get("month")), course = q.get("course") ?? "", pdf = q.get("format") === "pdf";
  if (!month) return new Response("Please choose a month.", { status: 400 });
  const [m, chosen] = await Promise.all([monthReport(year, month, { course, kinds: [kind] }), course ? prisma.course.findUnique({ where: { id: course }, select: { title: true } }) : null]);
  const subtitle = `${MONTHS[month - 1]} ${year}, ${chosen?.title ?? "all courses"}`, name = `${kind}-report-${monthKey(year, month)}`;
  let headers: string[], rows: Cell[][], title: string;
  if (kind === "attendance") {
    title = "Attendance report"; headers = ["Roll no", "Name", "Course", "Class days", "Present", "Absent", "Attendance", ...(pdf ? [] : ["Absent on"])];
    rows = m.pupils.flatMap((p) => { const d = m.days.get(p.id)!; return d.held ? [[p.roll, p.name, p.course, d.held, d.present, d.absent.length, percentText(daysPercent(d)), ...(pdf ? [] : [d.absent.map((x) => formatDate(parseDateInput(x))).join(", ")])]] : []; });
  } else {
    const w = WORDS[kind]; title = `${w.title} report`;
    headers = ["Roll no", "Name", "Course", "Given", w.done, w.missing, "Average", ...(pdf ? [] : m.work.map((x) => `${x.title} (${formatDate(parseDateInput(x.day))})`))];
    rows = m.pupils.flatMap((p) => { const s = sumOf(m.work, p.id); return s.given ? [[p.roll, p.name, p.course, s.given, s.done, s.missing, percentText(s.percent), ...(pdf ? [] : m.work.map((x) => resultText(x, x.results.get(p.id))))]] : []; });
  }
  return pdf ? pdfResponse(name, { title, subtitle, headers, rows }) : csvResponse(name, [headers, ...rows]);
}
