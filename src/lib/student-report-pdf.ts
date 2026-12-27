import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import { percentText } from "@/lib/reports";
import type { StudentReport } from "@/lib/student-report";

const [W, H] = [595.28, 841.89], M = 42, INK = rgb(0.08, 0.1, 0.15), GREY = rgb(0.32, 0.37, 0.45), RULE = rgb(0.8, 0.84, 0.9), WHITE = rgb(1, 1, 1), RED = rgb(0.7, 0.08, 0.2);
const safe = (t: string) => t.replace(/\s+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

/** One page for each student, more only when the month has very much work. */
export async function studentReportPdf(reports: StudentReport[], month: string, institute: { name: string; contact: string }, colour: string, logoOf: (doc: PDFDocument) => Promise<PDFImage | null>): Promise<Uint8Array> {
  const doc = await PDFDocument.create(), [font, bold, logo] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), logoOf(doc)]);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255), main = rgb(r, g, b), tint = rgb(r + (1 - r) * 0.92, g + (1 - g) * 0.92, b + (1 - b) * 0.92);
  const cut = (t: string, f: PDFFont, s: number, max: number) => { let v = safe(t); if (f.widthOfTextAtSize(v, s) <= max) return v; while (v && f.widthOfTextAtSize(`${v}...`, s) > max) v = v.slice(0, -1); return `${v.trim()}...`; };
  const wrap = (t: string, f: PDFFont, s: number, max: number) => { const out: string[] = []; for (const w of safe(t).split(" ")) { const last = out.at(-1); if (last !== undefined && f.widthOfTextAtSize(`${last} ${w}`, s) <= max) out[out.length - 1] = `${last} ${w}`; else out.push(w); } return out; };
  let page: PDFPage;
  const put = (t: string, x: number, y: number, o: { f?: PDFFont; s?: number; c?: RGB; max?: number; right?: boolean } = {}) => { const { f = font, s = 10, c = INK, max = W - M * 2 } = o, v = cut(t, f, s, max); page.drawText(v, { x: o.right ? x - f.widthOfTextAtSize(v, s) : x, y, size: s, font: f, color: c }); };
  const line = (y: number, c = RULE, t = 0.7) => page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: t, color: c });

  for (const p of reports) {
    page = doc.addPage([W, H]); let y = H - M;
    const lw = logo ? Math.min(120, (44 * logo.width) / logo.height) : 0;
    if (logo) page.drawImage(logo, { x: M, y: y - (lw * logo.height) / logo.width, width: lw, height: (lw * logo.height) / logo.width });
    const tx = M + (logo ? lw + 14 : 0); put(institute.name, tx, y - 15, { f: bold, s: 15, max: W - M - tx }); put(institute.contact, tx, y - 30, { s: 9, c: GREY, max: W - M - tx });
    y -= 58; page.drawRectangle({ x: M, y: y - 30, width: W - M * 2, height: 30, color: main }); put("Monthly report", M + 12, y - 20, { f: bold, s: 13, c: WHITE }); put(month, W - M - 12, y - 20, { f: bold, s: 13, c: WHITE, right: true }); y -= 54;
    put(p.name, M, y, { f: bold, s: 18 }); y -= 18;
    for (const [k, v] of [["Roll number", p.roll], ["Course", p.course], ...(p.father ? [["Father", p.father]] : [])]) { put(k, M, y, { c: GREY }); put(v, M + 80, y, { f: bold, max: W - M * 2 - 80 }); y -= 15; }
    y -= 8;
    const boxes = [{ name: "Result", percent: p.overall, note: p.place }, ...p.parts], bw = (W - M * 2) / boxes.length;
    page.drawRectangle({ x: M, y: y - 62, width: bw, height: 62, color: tint }); page.drawRectangle({ x: M, y: y - 62, width: W - M * 2, height: 62, borderColor: RULE, borderWidth: 0.8 });
    boxes.forEach((q, i) => { const x = M + i * bw; if (i) page.drawLine({ start: { x, y }, end: { x, y: y - 62 }, thickness: 0.8, color: RULE }); put(q.name, x + 8, y - 16, { s: 9, c: GREY, max: bw - 12 }); put(percentText(q.percent), x + 8, y - 37, { f: bold, s: 17, c: i ? INK : main, max: bw - 12 }); put(q.note, x + 8, y - 52, { s: 7.5, c: GREY, max: bw - 12 }); });
    y -= 84;
    const facts: [string, string][] = [["Absent on", p.absent.length ? p.absent.join(", ") : "No absent day"], ...(p.fees ? [["Fee of the month", p.fees] as [string, string]] : [])];
    for (const [k, v] of facts) { const rows = wrap(v, font, 10, W - M * 2 - 100); put(k, M, y, { c: GREY }); rows.forEach((l) => { put(l, M + 100, y); y -= 14; }); y -= 4; }
    y -= 8;
    const cols = [M + 8, M + 262, M + 345, W - M - 8], headRow = () => { page.drawRectangle({ x: M, y: y - 6, width: W - M * 2, height: 20, color: tint }); ["Work of the month", "Type", "Date"].forEach((t, i) => put(t, cols[i], y, { f: bold, s: 9.5 })); put("Result", cols[3], y, { f: bold, s: 9.5, right: true }); y -= 21; };
    headRow();
    for (const w of p.work) {
      if (y < 120) { page = doc.addPage([W, H]); y = H - M - 14; put(`${p.name}, ${month}`, M, y, { f: bold, s: 11 }); y -= 26; headRow(); }
      put(w.title, cols[0], y, { max: 246 }); put(w.kind, cols[1], y, { c: GREY, max: 78 }); put(w.day, cols[2], y, { c: GREY, max: 75 }); put(w.result, cols[3], y, { f: bold, c: w.low ? RED : INK, right: true, max: 100 }); line(y - 7); y -= 20;
    }
    if (!p.work.length) put("No assignment, assessment or quiz in this month.", cols[0], y, { c: GREY });
    for (const [t, x] of [["Teacher", M], ["Parent or guardian", W - M - 160]] as const) { page.drawLine({ start: { x, y: 66 }, end: { x: x + 160, y: 66 }, thickness: 0.8, color: GREY }); put(t, x, 53, { s: 9, c: GREY }); }
  }
  doc.setTitle(`Monthly report ${month}`);
  return doc.save();
}
