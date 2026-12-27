import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import { formatDate } from "@/lib/utils";

export type Cell = string | number | null | undefined;
export type TableReport = { title: string; subtitle?: string; headers: string[]; rows: Cell[][]; summary?: { label: string; value: string }[] };
export type Letterhead = { name: string; contact: string; colour: string };

const INK = rgb(0.08, 0.1, 0.15), GREY = rgb(0.36, 0.41, 0.49), RULE = rgb(0.87, 0.9, 0.94), ZEBRA = rgb(0.965, 0.973, 0.984), WHITE = rgb(1, 1, 1);
const S = 8.6, PAD = 6, LINE = 10.4;
/** The built-in fonts know Latin letters only. Anything else becomes "?" instead of stopping the file. */
const safe = (t: string) => t.replace(/\s+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?").trim();
const tidy = (t: string) => safe(t.replace(/^(Academy Dost|SkillTek)( Institute)?\s*·\s*/, "").replace(/\s*[·—]\s*/g, ", "));
const show = (c: Cell) => (c == null ? "" : typeof c === "number" ? c.toLocaleString("en-US", { maximumFractionDigits: 2 }) : safe(String(c)));
const NUMBER = /^(-?(Rs|PKR)?\s?[\d,]+(\.\d+)?%?|-)$/, TOTAL = /^(total|net profit|net loss)$/i;

function cut(t: string, f: PDFFont, s: number, max: number) {
  if (f.widthOfTextAtSize(t, s) <= max) return t;
  let v = t;
  while (v && f.widthOfTextAtSize(`${v}...`, s) > max) v = v.slice(0, -1);
  return `${v.trimEnd()}...`;
}
/** At most `most` lines; the last one ends with dots when there is more. */
function wrap(t: string, f: PDFFont, s: number, max: number, most: number): string[] {
  const words = t.split(" ").filter(Boolean), out: string[] = [];
  while (words.length && out.length < most) {
    if (out.length === most - 1) { out.push(cut(words.join(" "), f, s, max)); break; }
    let line = words.shift()!;
    while (words.length && f.widthOfTextAtSize(`${line} ${words[0]}`, s) <= max) line += ` ${words.shift()}`;
    out.push(cut(line, f, s, max));
  }
  return out.length ? out : [""];
}

/** A list as a document to keep: the letterhead, a title band, the totals in boxes, then the table with page numbers. */
export async function tablePdf(r: TableReport, head: Letterhead, logoOf: (doc: PDFDocument) => Promise<PDFImage | null>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const [font, bold, logo] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), logoOf(doc).catch(() => null)]);
  const [cr, cg, cb] = [1, 3, 5].map((i) => parseInt(head.colour.slice(i, i + 2), 16) / 255), main = rgb(cr, cg, cb), tint = rgb(cr + (1 - cr) * 0.9, cg + (1 - cg) * 0.9, cb + (1 - cb) * 0.9);
  const wide = r.headers.filter((_, i) => !r.rows.length || r.rows.some((row) => show(row[i]) !== "")).length > 6, [W, H] = wide ? [841.89, 595.28] : [595.28, 841.89], M = 36, title = tidy(r.title), name = safe(head.name);
  // A column that is empty in every line only takes room from the others, so it is left out.
  const all = r.rows.map((row) => r.headers.map((_, i) => show(row[i]))), used_ = r.headers.map((_, i) => !all.length || all.some((row) => row[i] !== ""));
  const headers = r.headers.filter((_, i) => used_[i]).map(safe), cells = all.map((row) => row.filter((_, i) => used_[i]));
  const total = cells.map((row) => row.some((c) => TOTAL.test(c)));

  // ---- columns: numbers keep their width and stand at the right, text gets the rest of the page
  const right = headers.map((_, i) => { const v = cells.filter((_, n) => !total[n]).map((row) => row[i]).filter(Boolean); return v.length > 0 && v.every((x) => NUMBER.test(x)); });
  const need = headers.map((h, i) => Math.min(wide ? 240 : 200, Math.max(right[i] ? bold.widthOfTextAtSize(h, S) : Math.min(bold.widthOfTextAtSize(h, S), 70), 24, ...cells.map((row, n) => (total[n] ? bold : font).widthOfTextAtSize(row[i], S))) + PAD * 2 + 2));
  // Numbers and short codes (roll numbers, dates) are never cut. Longer text shares what is left.
  const keep = headers.map((_, i) => right[i] || (need[i] <= 110 && cells.every((row) => !row[i].includes(" ") || row[i].length <= 12)));
  const room = W - M * 2, used = need.reduce((a, b) => a + b, 0);
  let widths: number[];
  if (used <= room) widths = need.map((n) => (n * room) / used);
  else {
    const fixed = need.reduce((a, n, i) => a + (keep[i] ? n : 0), 0), flex = used - fixed, share = Math.max(room - fixed, 0);
    widths = need.map((n, i) => (keep[i] ? n : Math.max(54, (n * share) / (flex || 1))));
    const all = widths.reduce((a, b) => a + b, 0);
    widths = widths.map((w) => (w * room) / all);
  }
  const lefts = widths.map((_, i) => M + widths.slice(0, i).reduce((a, b) => a + b, 0));
  const headLines = headers.map((h, i) => wrap(h, bold, S, widths[i] - PAD * 2, 2)), headH = Math.max(...headLines.map((l) => l.length)) * LINE + 10;
  const lines = cells.map((row, n) => row.map((c, i) => (right[i] ? [cut(c, total[n] ? bold : font, S, widths[i] - PAD * 2)] : wrap(c, total[n] ? bold : font, S, widths[i] - PAD * 2, 2))));

  let page: PDFPage, y = 0;
  const put = (t: string, x: number, at: number, o: { f?: PDFFont; s?: number; c?: RGB; max?: number; end?: boolean } = {}) => {
    const { f = font, s = S, c = INK, max = room } = o, v = cut(safe(t), f, s, max);
    page.drawText(v, { x: o.end ? x - f.widthOfTextAtSize(v, s) : x, y: at, size: s, font: f, color: c });
  };
  const tableHead = () => {
    page.drawRectangle({ x: M, y: y - headH, width: room, height: headH, color: main });
    headLines.forEach((l, i) => l.forEach((t, k) => put(t, right[i] ? lefts[i] + widths[i] - PAD : lefts[i] + PAD, y - 13 - k * LINE, { f: bold, c: WHITE, end: right[i], max: widths[i] - PAD * 2 })));
    y -= headH;
  };
  const newPage = () => {
    page = doc.addPage([W, H]);
    y = H - M;
    put(name, M, y - 9, { f: bold, s: 9.5, max: room / 2 });
    put(title, W - M, y - 9, { s: 9.5, c: GREY, end: true, max: room / 2 });
    y -= 18;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: RULE });
    y -= 12;
    tableHead();
  };

  // ---- the first page: letterhead, title, totals
  page = doc.addPage([W, H]);
  y = H - M;
  let lw = 0;
  if (logo) { const k = Math.min(110 / logo.width, 42 / logo.height); lw = logo.width * k; page.drawImage(logo, { x: M, y: y - logo.height * k, width: lw, height: logo.height * k }); }
  const tx = M + (lw ? lw + 14 : 0);
  put(name, tx, y - 15, { f: bold, s: 15, max: W - M - tx - 120 });
  put(head.contact, tx, y - 30, { s: 8.5, c: GREY, max: W - M - tx - 120 });
  put(`Made on ${formatDate(new Date())}`, W - M, y - 15, { s: 8.5, c: GREY, end: true });
  y -= 58;
  page.drawRectangle({ x: M, y: y - 32, width: room, height: 32, color: main });
  put(title, M + 14, y - 21, { f: bold, s: 14, c: WHITE, max: room * 0.62 });
  put(`${r.rows.filter((_, n) => !total[n]).length} ${r.rows.length === 1 ? "line" : "lines"}`, W - M - 14, y - 20.5, { s: 9.5, c: WHITE, end: true });
  y -= 32;
  if (r.subtitle) { y -= 16; put(tidy(r.subtitle), M, y, { s: 10, c: GREY }); y -= 6; }
  if (r.summary?.length) {
    y -= 12;
    const n = Math.min(r.summary.length, wide ? 6 : 4), bw = room / n;
    page.drawRectangle({ x: M, y: y - 48, width: room, height: 48, color: tint });
    r.summary.slice(0, n).forEach((s, i) => {
      const x = M + i * bw;
      if (i) page.drawLine({ start: { x, y: y - 8 }, end: { x, y: y - 40 }, thickness: 0.8, color: WHITE });
      put(s.label, x + 12, y - 17, { s: 8.5, c: GREY, max: bw - 20 });
      put(s.value, x + 12, y - 36, { f: bold, s: 14, max: bw - 20 });
    });
    y -= 48;
  }
  y -= 14;
  tableHead();

  // ---- the rows
  if (!cells.length) { put("Nothing to show for this choice.", M + PAD, y - 18, { c: GREY }); }
  cells.forEach((_, n) => {
    const h = Math.max(...lines[n].map((l) => l.length)) * LINE + 7;
    if (y - h < M + 22) newPage();
    if (total[n]) { page.drawRectangle({ x: M, y: y - h, width: room, height: h, color: tint }); page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: main }); }
    else if (n % 2) page.drawRectangle({ x: M, y: y - h, width: room, height: h, color: ZEBRA });
    lines[n].forEach((l, i) => l.forEach((t, k) => put(t, right[i] ? lefts[i] + widths[i] - PAD : lefts[i] + PAD, y - 12 - k * LINE, { f: total[n] ? bold : font, end: right[i], max: widths[i] - PAD * 2 })));
    y -= h;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: RULE });
  });

  // ---- page numbers, now that the number of pages is known
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    page = p;
    put(`${name}, ${title}`, M, 20, { s: 7.5, c: GREY, max: room - 80 });
    put(`Page ${i + 1} of ${pages.length}`, W - M, 20, { s: 7.5, c: GREY, end: true });
  });
  doc.setTitle(title);
  return doc.save();
}
