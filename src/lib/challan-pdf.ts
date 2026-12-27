import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type RGB } from "pdf-lib";
import { amountInWords, type ChallanItem } from "@/lib/challan";
import { formatDate } from "@/lib/utils";

/** The fees that are always on the slip, like on a printed form. The ones of this challan come first. */
const USUAL = ["Monthly Fee", "Admission Fee", "Registration Fee", "Exam Fee", "ID Card Fee", "Certificate Fee", "Transport Fee"];
const COPIES = ["Bank copy", "Institute copy", "Student copy"];
const [W, H] = [841.89, 595.28];
const EDGE = 20, GAP = 20, WIDE = (W - EDGE * 2 - GAP * 2) / 3, PAD = 7;
const INK = rgb(0.04, 0.05, 0.07), GREY = rgb(0.27, 0.3, 0.36), RULE = rgb(0.6, 0.66, 0.74), WHITE = rgb(1, 1, 1);

/** The built-in fonts know Latin letters only. Anything else becomes "?" instead of stopping the slip. */
const safe = (t: string) => t.replace(/\s+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2026]/g, "?").trim();
const cut = (t: string, f: PDFFont, s: number, max: number) => { let v = safe(t); if (f.widthOfTextAtSize(v, s) <= max) return v; while (v && f.widthOfTextAtSize(`${v}\u2026`, s) > max) v = v.slice(0, -1); return `${v.trim()}\u2026`; };

/** At most `most` lines; the last one ends with dots when there is more. */
function wrap(text: string, f: PDFFont, s: number, max: number, most: number): string[] {
  const lines: string[] = [], words = safe(text).split(" ").filter(Boolean);
  while (words.length && lines.length < most) {
    if (lines.length === most - 1) { lines.push(cut(words.join(" "), f, s, max)); break; }
    let line = words.shift()!;
    while (words.length && f.widthOfTextAtSize(`${line} ${words[0]}`, s) <= max) line += ` ${words.shift()}`;
    lines.push(cut(line, f, s, max));
  }
  return lines;
}

/** The same number of lines, but about equally long, so no word stands alone in the last one. */
function even(text: string, f: PDFFont, s: number, max: number, most: number): string[] {
  let best = wrap(text, f, s, max, most);
  if (best.at(-1)?.endsWith("\u2026")) return best;
  for (let w = max - 4; w > max / 2; w -= 4) { const next = wrap(text, f, s, w, most); if (next.length > best.length || next.some((l) => l.endsWith("\u2026"))) break; best = next; }
  return best;
}

export type ChallanSlip = {
  institute: { name: string; address: string; phone: string; email: string };
  bank: { name: string; branch: string; title: string; number: string; iban: string; note: string };
  student: { name: string; father: string; roll: string; course: string };
  challanNo: string; month: string; issued: Date; due: Date; items: ChallanItem[]; amount: number; lateFee: number; paid: number; owed: number; paidOn: Date | null; done: boolean; currency: string;
};

type LogoOf = (doc: PDFDocument) => Promise<PDFImage | null>;

/** One landscape A4 page with three equal copies side by side, to print and cut. `colour` is the institute's own colour. */
export const challanPdf = (c: ChallanSlip, colour: string, logoOf: LogoOf) => challansPdf([c], colour, logoOf, `Fee challan ${c.challanNo}`);

/** Many students in one file, a page for each. */
export async function challansPdf(slips: ChallanSlip[], colour: string, logoOf: LogoOf, title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const [font, bold, logo] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), logoOf(doc)]);
  for (const c of slips) drawSlip(doc, c, colour, font, bold, logo);
  doc.setTitle(title);
  return doc.save();
}

function drawSlip(doc: PDFDocument, c: ChallanSlip, colour: string, font: PDFFont, bold: PDFFont, logo: PDFImage | null) {
  const page = doc.addPage([W, H]);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255);
  const main = rgb(r, g, b), tint = rgb(r + (1 - r) * 0.9, g + (1 - g) * 0.9, b + (1 - b) * 0.9);
  const unit = c.currency === "PKR" ? "Rs" : c.currency, num = (n: number) => n.toLocaleString("en-US"), money = (n: number) => `${unit} ${num(n)}`;
  const top = H - EDGE, bottom = EDGE;

  // ---- what is on every copy, measured first so that the three are the same
  const inner = WIDE - PAD * 2;
  let big = 13, name = wrap(c.institute.name, bold, big, inner, 9);
  while (big > 9.5 && name.length > 2) { big -= 0.5; name = wrap(c.institute.name, bold, big, inner, 9); }
  name = even(c.institute.name, bold, big, inner, 3);
  const contact = [...even(c.institute.address, font, 7.5, inner, 2), ...wrap([c.institute.phone, c.institute.email].filter(Boolean).join(", "), font, 7.5, inner, 1)];
  const logoK = logo ? Math.min(118 / logo.width, 34 / logo.height) : 0, logoH = logo ? logo.height * logoK + 7 : 0;
  const headH = logoH + name.length * big * 1.15 + contact.length * 9.5 + 13;

  const course = wrap(c.student.course || "-", bold, 8.5, WIDE - 78 - PAD * 2, 2);
  const facts: [string, string[]][] = [["Challan no", [c.challanNo]], ["Roll no", [c.student.roll]], ["Student", [c.student.name]], ["Father", [c.student.father || "-"]], ["Course", course], ["Fee month", [c.month]], ["Issue date", [formatDate(c.issued)]], ["Due date", [formatDate(c.due)]]];
  const factH = 15.5, factsH = facts.reduce((n, [, v]) => n + factH + (v.length - 1) * 10, 0);

  const totals: [string, string][] = c.lateFee > 0 ? [["Total before due date", money(c.amount)], ["Total after due date", money(c.amount + c.lateFee)]] : [["Total to pay", money(c.amount)]];
  if (c.paid > 0) totals.push([c.paidOn ? `Received on ${formatDate(c.paidOn)}` : "Received", money(c.paid)], c.done ? ["Balance", "Nil, fully paid"] : ["Balance", money(Math.max(0, c.owed))]);
  const totalH = 17, words = wrap(amountInWords(c.amount, c.currency), font, 7.5, inner, 2);

  const bank = ([["Bank", [c.bank.name, c.bank.branch].filter(Boolean).join(", ")], ["Title", c.bank.title], ["Account", c.bank.number], ["IBAN", c.bank.iban]] as [string, string][]).filter(([, v]) => v.trim());
  const note = wrap(c.bank.note || (c.lateFee > 0 ? "Please pay before the due date, so there is no late fee. Keep this slip with you." : "Please keep this slip with you."), font, 7.5, inner, 3);
  const bankH = bank.length ? 15 + bank.length * 12 + 4 : 0, noteH = note.length * 9.5 + 9, signH = 46;

  // ---- the fees get what is left: first ours, then the usual ones as long as there is room
  const room = top - bottom - 17 - headH - factsH - 15 - totals.length * totalH - words.length * 9.5 - 8 - bankH - noteH - signH;
  let fees: [string, number][] = c.items.map((i) => [i.label, i.amount]);
  if (c.lateFee > 0) fees.push(["Late fee, after due date", c.lateFee]);
  const most = Math.floor(room / 10);
  if (fees.length > most) { const late = c.lateFee > 0 ? [fees.pop()!] : [], keep = fees.slice(0, most - 1 - late.length), rest = fees.slice(keep.length); fees = [...keep, [`${rest.length} other fees`, rest.reduce((n, [, v]) => n + v, 0)], ...late]; }
  const have = new Set(c.items.map((i) => i.label.trim().toLowerCase()));
  for (const label of USUAL) if (!have.has(label.toLowerCase()) && (fees.length + 1) * 13.5 <= room) fees.splice(c.lateFee > 0 ? fees.length - 1 : fees.length, 0, [label, 0]);
  const feeH = Math.min(17, room / fees.length);

  COPIES.forEach((copy, n) => {
    const x = EDGE + n * (WIDE + GAP), right = x + WIDE, mid = x + WIDE / 2;
    const put = (t: string, at: number, y: number, o: { f?: PDFFont; s?: number; color?: RGB; side?: "left" | "right" | "middle"; max?: number } = {}) => {
      const { f = font, s = 8.5, color = INK, side = "left", max = inner } = o, v = cut(t, f, s, max), w = f.widthOfTextAtSize(v, s);
      page.drawText(v, { x: side === "left" ? at : side === "right" ? at - w : at - w / 2, y, size: s, font: f, color });
    };
    const across = (y: number, color = RULE, thickness = 0.6) => page.drawLine({ start: { x, y }, end: { x: right, y }, thickness, color });
    const down = (at: number, from: number, to: number) => page.drawLine({ start: { x: at, y: from }, end: { x: at, y: to }, thickness: 0.6, color: RULE });
    const fill = (y: number, h: number, color: RGB) => page.drawRectangle({ x, y: y - h, width: WIDE, height: h, color });

    let y = top;
    fill(y, 17, main); put(copy, mid, y - 12, { f: bold, s: 9.5, color: WHITE, side: "middle" }); y -= 17;

    let at = y - 7;
    if (logo) { page.drawImage(logo, { x: mid - (logo.width * logoK) / 2, y: at - logo.height * logoK, width: logo.width * logoK, height: logo.height * logoK }); at -= logoH; }
    for (const l of name) { put(l, mid, at - big * 0.8, { f: bold, s: big, side: "middle" }); at -= big * 1.15; }
    at -= 1;
    for (const l of contact) { put(l, mid, at - 7, { s: 7.5, color: GREY, side: "middle" }); at -= 9.5; }
    y -= headH; across(y, main, 1);

    const from = y;
    facts.forEach(([k, v], i) => {
      const h = factH + (v.length - 1) * 10, last = i === facts.length - 1;
      if (last) fill(y, h, tint);
      put(k, x + PAD, y - 10.8, { s: 8.5, color: last ? INK : GREY, f: last ? bold : font });
      v.forEach((l, j) => put(l, x + 78 + PAD, y - 10.8 - j * 10, { f: bold, max: WIDE - 78 - PAD * 2 }));
      y -= h; across(y, last ? main : RULE, last ? 1 : 0.6);
    });
    down(x + 78, from, y);

    const split = right - 78, begin = y;
    fill(y, 15, tint); put("Description", x + PAD, y - 10.5, { f: bold }); put(`Amount (${unit})`, right - PAD, y - 10.5, { f: bold, side: "right" }); y -= 15; across(y);
    for (const [label, amount] of fees) {
      const base = y - feeH / 2 - 2.9, s = Math.min(8.5, feeH - 2);
      put(label, x + PAD, base, { s, color: amount ? INK : GREY, max: WIDE - 78 - PAD * 2 }); put(num(amount), right - PAD, base, { s, f: amount ? bold : font, color: amount ? INK : GREY, side: "right", max: 78 - PAD * 2 });
      y -= feeH; across(y);
    }
    down(split, begin, y);
    totals.forEach(([k, v], i) => { const strong = i === 0; if (strong) fill(y, totalH, main); put(k, x + PAD, y - 11.8, { f: bold, s: 9, color: strong ? WHITE : INK, max: WIDE - 95 }); put(v, right - PAD, y - 11.8, { f: bold, s: strong ? 10.5 : 9, color: strong ? WHITE : INK, side: "right", max: 95 }); y -= totalH; across(y); });
    words.forEach((l, i) => put(l, x + PAD, y - 10.5 - i * 9.5, { s: 7.5, color: GREY })); y -= words.length * 9.5 + 8; across(y);

    if (bank.length) {
      put("Pay online or at the bank", x + PAD, y - 11, { f: bold, color: main });
      bank.forEach(([k, v], i) => { put(k, x + PAD, y - 24 - i * 12, { s: 8, color: GREY }); put(v, x + 50, y - 24 - i * 12, { s: 8.5, f: bold, max: WIDE - 50 - PAD }); });
      y -= bankH; across(y);
    }
    note.forEach((l, i) => put(l, x + PAD, y - 11 - i * 9.5, { s: 7.5, color: GREY })); y -= noteH; across(y);

    put("Bank stamp", x + PAD, bottom + 7, { s: 8, color: GREY });
    page.drawLine({ start: { x: right - PAD - 104, y: bottom + 18 }, end: { x: right - PAD, y: bottom + 18 }, thickness: 0.7, color: GREY });
    put("Accountant signature", right - PAD - 52, bottom + 7, { s: 8, color: GREY, side: "middle" });
    page.drawRectangle({ x, y: bottom, width: WIDE, height: top - bottom, borderColor: main, borderWidth: 1.2 });
    // Where to cut
    if (n < 2) page.drawLine({ start: { x: right + GAP / 2, y: 8 }, end: { x: right + GAP / 2, y: H - 8 }, thickness: 0.7, color: RULE, dashArray: [5, 4] });
  });
}
