import { PDFDocument, StandardFonts, rgb, type PDFEmbeddedPage, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import { pdfLogo } from "@/lib/brand";
import { LETTER_KINDS, RECEIPT, type LetterKind } from "@/lib/letters";
import { prisma } from "@/lib/prisma";
import { INSTITUTE } from "@/lib/institute";

const A4 = [595.28, 841.89] as const;
const CM = 28.35;
const INK = rgb(0.04, 0.05, 0.07), GREY = rgb(0.23, 0.25, 0.3);

/** The built-in fonts know Latin letters and the usual signs. Anything else becomes "?" instead of stopping the letter. */
const safe = (t: string) => t.replace(/\t/g, "  ").replace(/[^\n\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, "?");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of safe(text).split(/\s+/).filter(Boolean)) {
    // A word that is longer than the line is cut into pieces.
    while (font.widthOfTextAtSize(word, size) > width) {
      let n = word.length - 1;
      while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
      if (line) { lines.push(line); line = ""; }
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const colour = (hex: string): RGB => rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));

type Look = {
  name: string; tagline: string; address: string; phone: string; email: string; web: string;
  main: RGB; dark: RGB; light: RGB; logo: PDFImage | null; font: PDFFont; bold: PDFFont;
};

const ICONS: Record<"pin" | "phone" | "mail" | "web", string> = {
  pin: "M12 1C7.6 1 4 4.6 4 9c0 6 8 14 8 14s8-8 8-14c0-4.400-3.600-8-8-8Z",
  phone: "M6.500 2 10 2.500 11 8 8.500 10C9.500 12.500 11.500 14.500 14 15.500L16 13 21.500 14 22 17.500C22 20 20 22 17.500 22 9 22 2 15 2 6.500 2 4 4 2 6.500 2Z",
  mail: "M2 4H22V20H2Z",
  web: "M12 1A11 11 0 1 0 12 23A11 11 0 1 0 12 1Z",
};

/** Stripes in a corner: a light one in the tip, then the main colour, then the dark one. */
function corner(page: PDFPage, look: Look, x: number, y: number, dx: 1 | -1, dy: 1 | -1, size: number) {
  const at = (a: number, b: number) => `${(dx * a * size).toFixed(2)} ${(dy * b * size).toFixed(2)}`;
  const band = (from: number, to: number) => (from ? `M${at(from, 0)}L${at(to, 0)}L${at(0, to)}L${at(0, from)}Z` : `M${at(0, 0)}L${at(to, 0)}L${at(0, to)}Z`);
  // drawSvgPath counts downwards from the point it gets.
  page.drawSvgPath(band(0, 0.3), { x, y, color: look.light });
  page.drawSvgPath(band(0.37, 0.7), { x, y, color: look.main });
  page.drawSvgPath(band(0.77, 1), { x, y, color: look.dark });
}

function drawOurs(page: PDFPage, look: Look) {
  const [W, H] = A4, { font, bold } = look;
  corner(page, look, 0, H, 1, 1, 66);
  corner(page, look, W, H, -1, 1, 54);
  corner(page, look, W, 0, -1, -1, 60);

  // Left: the logo. A wide logo has the name in it; beside a small one the name is written.
  const left = 72, split = 322, room = split - left - 16;
  if (look.logo) {
    const { width, height } = look.logo, wide = width / height > 2.2;
    const k = Math.min((wide ? room : 78) / width, 62 / height), w = width * k, h = height * k;
    page.drawImage(look.logo, { x: left, y: H - 65 - h / 2, width: w, height: h });
    if (!wide) heading(page, look, left + w + 12, room - w - 12, H - 65);
  } else heading(page, look, left, room, H - 65);

  // Right: how to reach the institute.
  const rows = ([["pin", look.address], ["phone", look.phone], ["mail", look.email], ["web", look.web]] as const).filter(([, t]) => t).map(([icon, t]) => ({ icon, lines: wrap(t, font, 8.5, W - 58 - split - 30).slice(0, 3) }));
  const tall = rows.reduce((n, r) => n + r.lines.length * 10.5 + 5, -5);
  if (rows.length) page.drawLine({ start: { x: split, y: H - 65 + Math.max(tall, 50) / 2 + 4 }, end: { x: split, y: H - 65 - Math.max(tall, 50) / 2 - 4 }, thickness: 0.8, color: look.main });
  let y = H - 65 + tall / 2;
  for (const r of rows) {
    page.drawSvgPath(ICONS[r.icon], { x: split + 11, y: y + 0.5, scale: 0.4, color: look.dark });
    if (r.icon === "pin") page.drawCircle({ x: split + 15.8, y: y - 3.1, size: 1.3, color: rgb(1, 1, 1) });
    if (r.icon === "mail") page.drawSvgPath("M3 6 12 13 21 6", { x: split + 11, y: y + 0.5, scale: 0.4, borderColor: rgb(1, 1, 1), borderWidth: 2 });
    if (r.icon === "web") page.drawSvgPath("M1 12H23M12 1C5 8 5 16 12 23C19 16 19 8 12 1", { x: split + 11, y: y + 0.5, scale: 0.4, borderColor: rgb(1, 1, 1), borderWidth: 1.3 });
    for (const l of r.lines) { page.drawText(l, { x: split + 27, y: y - 7.5, size: 8.5, font, color: INK }); y -= 10.5; }
    y -= 5;
  }

  // The logo again in the middle, very light, behind the words.
  if (look.logo) {
    const k = Math.min(330 / look.logo.width, 230 / look.logo.height);
    page.drawImage(look.logo, { x: (W - look.logo.width * k) / 2, y: (H - look.logo.height * k) / 2, width: look.logo.width * k, height: look.logo.height * k, opacity: 0.07 });
  }

  // Below: the address and the slogan between two lines.
  const middle = W / 2;
  if (look.address) {
    const [line] = wrap(`Address: ${look.address}`, font, 9, W - 150);
    page.drawText(line, { x: middle - font.widthOfTextAtSize(line, 9) / 2, y: 44, size: 9, font, color: INK });
  }
  const slogan = safe(look.tagline || look.name).toUpperCase().slice(0, 60);
  let gap = 2.2, wide = 0;
  for (; gap >= 0; gap -= 0.4) { wide = [...slogan].reduce((n, c) => n + font.widthOfTextAtSize(c, 7.5) + gap, -gap); if (wide < W - 270) break; }
  gap = Math.max(gap, 0);
  let x = middle - wide / 2;
  for (const c of slogan) { page.drawText(c, { x, y: 27, size: 7.5, font, color: look.main }); x += font.widthOfTextAtSize(c, 7.5) + gap; }
  for (const [a, b] of [[middle - wide / 2 - 62, middle - wide / 2 - 10], [middle + wide / 2 + 10, middle + wide / 2 + 62]]) page.drawLine({ start: { x: a, y: 29.5 }, end: { x: b, y: 29.5 }, thickness: 0.8, color: look.main, dashArray: [5, 3] });
}

function heading(page: PDFPage, look: Look, x: number, width: number, middle: number) {
  let size = 22, lines = wrap(look.name, look.bold, size, width);
  while (size > 12 && (lines.length > 2 || lines.some((l) => !look.name.includes(l)))) { size -= 1; lines = wrap(look.name, look.bold, size, width); }
  lines = lines.slice(0, 3);
  const small = look.tagline ? wrap(look.tagline, look.font, 8.5, width).slice(0, 2) : [];
  let y = middle + (lines.length * size * 1.1 + small.length * 11) / 2 - size * 0.8;
  for (const l of lines) { page.drawText(l, { x, y, size, font: look.bold, color: look.dark }); y -= size * 1.1; }
  y += size * 0.25;
  for (const l of small) { page.drawText(l, { x, y: y - 4, size: 8.5, font: look.font, color: GREY }); y -= 11; }
}

export type LetterText = { kind: LetterKind; refNo: string; date: Date; toTitle: string; toName: string; job: string; subject: string; body: string; signName: string; signJob: string };

/** The finished letter: on the institute's own letterhead when it uploaded one, otherwise on ours with its logo and colour. */
export async function letterPdf(letter: LetterText, ours = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const [font, bold, logo, setting, own] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), pdfLogo(doc), prisma.setting.findFirst(),
    ours ? null : prisma.letterhead.findFirst(),
  ]);
  const name = setting?.instituteName || INSTITUTE.name;
  const main = colour("#0a5fe0"), mix = (k: number, to: number): RGB => rgb(main.red + (to - main.red) * k, main.green + (to - main.green) * k, main.blue + (to - main.blue) * k);
  const look: Look = {
    name, tagline: setting?.tagline ?? "", address: setting?.address ?? "", phone: setting?.phone ?? "", email: setting?.email ?? "",
    web: "theskilltek.com", main, dark: mix(0.55, 0), light: mix(0.6, 1), logo, font, bold,
  };

  let back: PDFEmbeddedPage | PDFImage | null = null;
  if (own?.useOwn) back = own.type === "pdf" ? (await doc.embedPdf(own.data, [0]))[0] : await doc.embedJpg(own.data);
  // A PDF keeps its own paper size. A picture is stretched to A4 only when it has about that shape.
  const [W, H] = back && own?.type === "pdf" ? [back.width, back.height] : A4;
  const top = H - (back ? own!.topCm * CM : 146), bottom = back ? own!.bottomCm * CM : 84, L = 72, R = W - 72, size = 11, step = 16.5;

  let page!: PDFPage, y = 0;
  const fresh = () => {
    page = doc.addPage([W, H]);
    if (!back) drawOurs(page, look);
    else if (own!.type === "pdf") page.drawPage(back as PDFEmbeddedPage, { x: 0, y: 0, width: W, height: H });
    else { const k = Math.min(W / back.width, H / back.height), full = Math.abs(back.height / back.width - H / W) < 0.12; const w = full ? W : back.width * k, h = full ? H : back.height * k; page.drawImage(back as PDFImage, { x: (W - w) / 2, y: H - h, width: w, height: h }); }
    y = top;
  };
  const need = (space: number) => { if (y - space < bottom) fresh(); };
  const put = (text: string, o: { f?: PDFFont; s?: number; x?: number; color?: RGB; after?: number } = {}) => {
    const { f = font, s = size, x = L, color = INK, after = 0 } = o;
    for (const l of wrap(text, f, s, R - x)) { need(step); page.drawText(l, { x, y: y - s, size: s, font: f, color }); y -= s * 1.5; }
    y -= after;
  };

  fresh();
  const day = letter.date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });
  page.drawText(safe(`Ref: ${letter.refNo}`), { x: L, y: y - size, size: 10, font, color: GREY });
  page.drawText(day, { x: R - font.widthOfTextAtSize(day, size), y: y - size, size, font, color: INK });
  y -= 38;
  const person = [letter.toTitle, letter.toName].filter(Boolean).join(" ");
  if (letter.kind !== "EXPERIENCE") {
    put(person, { f: bold });
    if (letter.job) put(letter.job, { color: GREY });
    y -= 12;
  }
  put(letter.subject, { f: bold, s: 15, after: 10 });
  put(letter.kind === "EXPERIENCE" ? "To whom it may concern," : `Dear ${person},`, { after: 8 });
  for (const part of letter.body.replace(/\r/g, "").split(/\n{2,}/)) {
    for (const line of part.split("\n").filter((l) => l.trim())) {
      const n = /^\s*(\d{1,2}[.)]|[-\u2022])\s+(.*)$/.exec(line);
      if (!n) { put(line); continue; }
      need(step);
      page.drawText(safe(n[1]), { x: L + 4, y: y - size, size, font, color: INK });
      put(n[2], { x: L + 24, after: 3 });
    }
    y -= 8;
  }

  // The names for signing stay together on one page.
  const receipt = RECEIPT[letter.kind], block = 112;
  need(block + (receipt ? 0 : 0));
  y -= 8;
  put(letter.kind === "EXPERIENCE" || letter.kind === "WARNING" ? "Regards," : "Yours sincerely,");
  y -= 40;
  const half = (R - L - 40) / 2, from = y;
  page.drawLine({ start: { x: L, y }, end: { x: L + half, y }, thickness: 0.8, color: GREY });
  const sign = (x: number, rows: [string, PDFFont, RGB][]) => { let at = from - 14; for (const [t, f, color] of rows) { for (const l of wrap(t, f, 10.5, half).slice(0, 2)) { page.drawText(l, { x, y: at, size: 10.5, font: f, color }); at -= 14; } } };
  sign(L, ([[letter.signName, bold, INK], [letter.signJob, font, GREY], [name, font, GREY]] as [string, PDFFont, RGB][]).filter(([t]) => t));
  if (receipt) {
    page.drawLine({ start: { x: L + half + 40, y: from }, end: { x: R, y: from }, thickness: 0.8, color: GREY });
    sign(L + half + 40, [[receipt, font, GREY], [person, bold, INK], ["Date: ____________", font, GREY]]);
  }
  doc.setTitle(`${LETTER_KINDS[letter.kind].name}, ${letter.toName}`);
  doc.setAuthor(name);
  return doc.save();
}
