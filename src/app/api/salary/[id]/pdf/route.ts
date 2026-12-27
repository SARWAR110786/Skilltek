import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { sessionFor } from "@/lib/auth";
import { MONTHS, amountInWords } from "@/lib/challan";
import { drawLogo, pdfLogo } from "@/lib/brand";
import { prisma } from "@/lib/prisma";
import type { Line } from "@/lib/salary";
import { formatCurrency, formatDate } from "@/lib/utils";

const INK = rgb(0.04, 0.05, 0.07), GREY = rgb(0.23, 0.25, 0.3), RULE = rgb(0.8, 0.83, 0.87), BLUE = rgb(0.04, 0.37, 0.88);

/** The salary slip. The office can open every slip, a teacher only the own ones. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await sessionFor("money");
  if (!user || user.role === "STUDENT") return new Response("Unauthorized", { status: 401 });
  const [s, setting] = await Promise.all([
    prisma.salary.findFirst({ where: { id: (await params).id, approvedAt: { not: null }, ...(user.role === "ADMIN" ? {} : { staff: { teacher: { userId: user.id } } }) } }),
    prisma.setting.findFirst(),
  ]);
  if (!s) return new Response("Not found", { status: 404 });

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([595.28, 520]);
  const L = 48, R = 547;
  // The built-in fonts have no letters outside Latin; such a letter becomes "?" instead of stopping the slip.
  const safe = (t: string) => t.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
  const put = (t: string, x: number, y: number, o: { f?: typeof font; size?: number; color?: typeof INK; right?: boolean; max?: number } = {}) => {
    const { f = font, size = 11, color = INK, right, max = R - L } = o;
    let v = safe(t);
    while (v.length > 1 && f.widthOfTextAtSize(v, size) > max) v = v.slice(0, -1);
    page.drawText(v, { x: right ? x - f.widthOfTextAtSize(v, size) : x, y, size, font: f, color });
  };
  const line = (y: number) => page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.8, color: RULE });

  const logo = await pdfLogo(doc);
  const T = logo ? L + drawLogo(page, logo, L, 478, 96, 46) + 12 : L;
  put(setting?.instituteName ?? user.name, T, 458, { f: bold, size: 20, max: 390 - T });
  // A long address gets two lines instead of being cut.
  const words = safe([setting?.address, setting?.phone].filter(Boolean).join(", ")).split(" "), room = 390 - T, two = ["", ""];
  let row = 0;
  for (const w of words) { const next = `${two[row]} ${w}`.trim(); if (row === 0 && font.widthOfTextAtSize(next, 10) > room) row = 1; two[row] = `${two[row]} ${w}`.trim(); }
  two.forEach((t, i) => put(t, T, 442 - i * 12, { size: 10, color: GREY, max: room }));
  put("Salary slip", R, 460, { f: bold, size: 15, color: BLUE, right: true });
  put(`${MONTHS[s.month - 1]} ${s.year}`, R, 442, { right: true });
  line(424);
  put(s.name ?? "", L, 400, { f: bold, size: 14 });
  if (s.job) put(s.job, L, 384, { color: GREY });
  put(`Approved on ${formatDate(s.approvedAt)}`, R, 400, { size: 10, color: GREY, right: true });

  let y = 350;
  const rows: [string, string, string][] = [
    ...((s.lines ?? []) as Line[]).map((l): [string, string, string] => [l.label, l.how, formatCurrency(l.amount)]),
    ...([["Bonus", s.bonus, ""], ["Deduction", s.deduction, "- "], ["Advance", s.advance, "- "]] as const).filter(([, n]) => n > 0).map(([k, n, sign]): [string, string, string] => [k, k === "Advance" ? "Already given" : "", `${sign}${formatCurrency(n)}`]),
  ];
  for (const [label, how, amount] of rows) {
    put(label, L, y, { f: bold });
    put(how, L + 100, y, { size: 10, color: GREY, max: 290 });
    put(amount, R, y, { right: true });
    line(y - 9);
    y -= 27;
  }
  put("To pay", L, y - 6, { f: bold, size: 14 });
  put(formatCurrency(s.net ?? 0), R, y - 6, { f: bold, size: 16, right: true });
  put(amountInWords(s.net ?? 0), L, y - 24, { size: 10, color: GREY });
  put(s.paid >= (s.net ?? 0) - 0.5 ? `Paid${s.paidAt ? ` on ${formatDate(s.paidAt)}` : ""}${s.paidMethod ? `, ${s.paidMethod}` : ""}` : s.paid > 0 ? `${formatCurrency(s.paid)} paid, ${formatCurrency((s.net ?? 0) - s.paid)} left` : "Not paid yet", R, y - 24, { size: 10, color: GREY, right: true });
  if (s.note) put(`Note: ${s.note}`, L, y - 46, { size: 10, color: GREY });
  page.drawLine({ start: { x: L, y: 62 }, end: { x: L + 170, y: 62 }, thickness: 0.8, color: GREY });
  page.drawLine({ start: { x: R - 170, y: 62 }, end: { x: R, y: 62 }, thickness: 0.8, color: GREY });
  put("Signature of the office", L, 46, { size: 10, color: GREY });
  put("Signature of the employee", R, 46, { size: 10, color: GREY, right: true });

  const name = `salary-${s.year}-${String(s.month).padStart(2, "0")}.pdf`;
  return new Response(Buffer.from(await doc.save()), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" } });
}
