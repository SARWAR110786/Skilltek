import { sessionFor } from "@/lib/auth";
import { pdfLogo } from "@/lib/brand";
import { monthName } from "@/lib/challan";
import { challansPdf } from "@/lib/challan-pdf";
import { slipColour, slipOf, slipParts } from "@/lib/challan-slip";
import { prisma } from "@/lib/prisma";

const MOST = 500;
const page = (text: string, status: number) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" } });

/**
 * Many challans in one PDF, a page for each student.
 * ?month=2026-12 with &course= and &unpaid=1, or ?from=CH-2026-0110&to=CH-2026-0133 for the ones just issued.
 */
export async function GET(req: Request) {
  const user = await sessionFor("fees");
  if (!user || user.role !== "ADMIN") return page("Unauthorized", 401);
  const q = new URL(req.url).searchParams, m = /^(\d{4})-(\d{2})$/.exec(q.get("month") ?? ""), from = q.get("from") ?? "", to = q.get("to") ?? "";
  if (!m && !(from && to)) return page("Please choose a month.", 400);
  const year = Number(m?.[1]), month = Number(m?.[2]);
  const [challans, setting] = await Promise.all([
    prisma.challan.findMany({
      where: m ? {
        // Old challans have no fee month: the list shows them in the month they were issued, so they are printed with it.
        OR: [{ feeYear: year, feeMonth: month }, { feeMonth: null, createdAt: { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) } }],
        ...(q.get("course") ? { student: { courseId: q.get("course")! } } : {}), ...(q.get("unpaid") ? { status: { not: "PAID" } } : {}),
      } : { challanNo: { gte: from, lte: to } },
      include: slipParts, orderBy: [{ student: { admissionNo: "asc" } }, { challanNo: "asc" }], take: MOST + 1,
    }),
    prisma.setting.findFirst(),
  ]);
  if (!challans.length) return page("There are no challans to print.", 404);
  if (challans.length > MOST) return page(`These are more than ${MOST} challans. Please choose one course.`, 400);
  const course = q.get("course") ? challans[0].student.course?.title ?? "" : "", name = ["Fee challans", course, m ? `${monthName(month - 1)} ${year}` : ""].filter(Boolean).join(" ");
  const pdf = await challansPdf(challans.map((c) => slipOf(c, setting)), slipColour(setting), pdfLogo, name);
  return new Response(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf"`, "Cache-Control": "private, no-store" } });
}
