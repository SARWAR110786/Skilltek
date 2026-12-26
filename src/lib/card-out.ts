import fontkit from "@pdf-lib/fontkit";
import qrcode from "qrcode-generator";
import { PDFDocument, clip, drawObject, drawSvgPath, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb, type PDFFont, type PDFImage, type PDFPage, type PDFRef } from "pdf-lib";
import { FONTS, type Font } from "@/lib/card-fonts";
import { CARD, draw, type Measure, type Paper, type Scene, type Shape } from "@/lib/card-draw";

type Kit = { unitsPerEm: number; hasGlyphForCodePoint(c: number): boolean; glyphForCodePoint(c: number): { id: number; advanceWidth: number; path: { toSVG(): string } } };
const kits = new Map<Font, Kit>();
const kit = (f: Font) => { let k = kits.get(f); if (!k) kits.set(f, (k = fontkit.create(Buffer.from(FONTS[f], "base64")) as unknown as Kit)); return k; };

/** Letters the fonts do not have: first without the accent, then a question mark. */
function clean(f: Font, s: string): string {
  const k = kit(f), has = (c: string) => k.hasGlyphForCodePoint(c.codePointAt(0)!);
  return [...s].map((c) => (has(c) ? c : [...c.normalize("NFKD")].filter(has).join("") || (/\s/.test(c) ? " " : "?"))).join("");
}
export const measure: Measure = (f, s) => { const k = kit(f); let w = 0; for (const c of clean(f, s)) w += k.glyphForCodePoint(c.codePointAt(0)!).advanceWidth; return w / k.unitsPerEm; };

/** The squares of a QR code, one path piece for each row of dark squares. */
export function qrOf(text: string): NonNullable<Paper["qr"]> {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const size = q.getModuleCount(); let d = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (q.isDark(y, x)) { let w = 1; while (x + w < size && q.isDark(y, x + w)) w++; d += `M${x} ${y}h${w}`; x += w; }
  return { size, d };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** The picture for the screen. Letters are drawn as shapes, so it needs no fonts and holds no text that could be code. */
export function toSvg({ w, h, shapes }: Scene, id: string, urls: { logo: string | null; photo: string | null; sign: string | null }): string {
  const defs = new Map<string, string>(); let out = "";
  for (const s of shapes) {
    if (s.t === "path") { if (s.fill || s.stroke) out += `<path d="${s.d}" fill="${s.fill ?? "none"}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.sw ?? 1}"` : ""}${s.o != null ? ` opacity="${s.o}"` : ""}/>`; }
    else if (s.t === "image") { const u = urls[s.what]; if (u) out += `<image href="${esc(u)}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" preserveAspectRatio="xMidYMid ${s.what === "photo" ? "slice" : "meet"}"/>`; }
    else {
      const k = kit(s.font), z = s.size / k.unitsPerEm; let at = 0, t = "";
      for (const c of clean(s.font, s.s)) { const g = k.glyphForCodePoint(c.codePointAt(0)!), key = `${id}${s.font[0]}${s.font.length}-${g.id}`; if (c.trim()) { if (!defs.has(key)) defs.set(key, `<path id="${key}" d="${g.path.toSVG().replace(/-?\d+\.\d+/g, (v) => String(Math.round(+v)))}"/>`); t += `<use href="#${key}"${at ? ` x="${at}"` : ""}/>`; } at += g.advanceWidth; }
      out += `<g fill="${s.color}" transform="translate(${s.x} ${s.y}) scale(${+z.toFixed(5)} ${-(+z.toFixed(5))})">${t}</g>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs>${[...defs.values()].join("")}</defs>${out}</svg>`;
}

const colour = (hex: string) => rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));
export type Sheet = { paper: Paper; photo: Uint8Array | null };
type Pictures = { logo: Uint8Array | null; sign: Uint8Array | null };

/** One PDF. Certificates have a page each; cards are put together on A4 with cutting marks, or alone at their real size. */
export async function toPdf(sheets: Sheet[], pictures: Pictures, title: string, a4: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit); doc.setTitle(title);
  const fonts = new Map<Font, PDFFont>();
  for (const f of Object.keys(FONTS) as Font[]) fonts.set(f, await doc.embedFont(Buffer.from(FONTS[f], "base64"), { subset: true, features: { liga: false, kern: false, calt: false } }));
  const picture = async (b: Uint8Array | null) => { try { return b && (b[0] === 0xff ? await doc.embedJpg(b) : await doc.embedPng(b)); } catch (e) { console.error("[cards] picture not shown:", e); return null; } };
  const logo = await picture(pictures.logo), sign = await picture(pictures.sign);
  const frames = new Map<string, PDFRef>();
  const place = (page: PDFPage, scene: Scene, x: number, y: number, photo: PDFImage | null) => {
    const top = page.getHeight() - y;
    // Nothing may be drawn outside the card: the next one is beside it.
    page.pushOperators(pushGraphicsState(), rectangle(x, top - scene.h, scene.w, scene.h), clip(), endPath());
    // The frame of a certificate is kept once and used on every page, so a whole class stays a small file.
    let from = 0; while (from < scene.base && scene.shapes[from].t === "path" && (scene.shapes[from] as { o?: number }).o == null) from++;
    if (from) {
      const paths = scene.shapes.slice(0, from) as Extract<Shape, { t: "path" }>[], key = JSON.stringify(paths);
      let ref = frames.get(key);
      if (!ref) frames.set(key, (ref = doc.context.register(doc.context.formXObject(paths.filter((s) => s.fill || s.stroke).flatMap((s) => drawSvgPath(s.d, { x: 0, y: scene.h, scale: 1, color: s.fill ? colour(s.fill) : undefined, borderColor: s.stroke ? colour(s.stroke) : undefined, borderWidth: s.stroke ? s.sw ?? 1 : 0 })), { BBox: doc.context.obj([0, 0, scene.w, scene.h]) }))));
      page.pushOperators(drawObject(page.node.newXObject("Frame", ref)));
    }
    for (const s of scene.shapes.slice(from)) {
      if (s.t === "path") { if (s.fill || s.stroke) page.drawSvgPath(s.d, { x, y: top, color: s.fill ? colour(s.fill) : undefined, borderColor: s.stroke ? colour(s.stroke) : undefined, borderWidth: s.stroke ? s.sw ?? 1 : 0, opacity: s.o, borderOpacity: s.o }); }
      else if (s.t === "text") page.drawText(clean(s.font, s.s), { x: x + s.x, y: top - s.y, size: s.size, font: fonts.get(s.font)!, color: colour(s.color) });
      else {
        const im = s.what === "photo" ? photo : s.what === "logo" ? logo : sign; if (!im) continue;
        // The photo fills its frame and is cut at the sides; a logo is shown whole.
        const k = (s.what === "photo" ? Math.max : Math.min)(s.w / im.width, s.h / im.height), w = im.width * k, h = im.height * k;
        page.pushOperators(pushGraphicsState());
        page.pushOperators(rectangle(x + s.x, top - s.y - s.h, s.w, s.h), clip(), endPath());
        page.drawImage(im, { x: x + s.x + (s.w - w) / 2, y: top - s.y - s.h + (s.h - h) / 2, width: w, height: h });
        page.pushOperators(popGraphicsState());
      }
    }
    page.pushOperators(popGraphicsState());
  };
  const made: { front: Scene; back: Scene | null; photo: PDFImage | null; card: boolean }[] = [];
  for (const s of sheets) { const front = draw(s.paper, measure); made.push({ front, back: s.paper.look.back && front.w < 300 ? draw(s.paper, measure, "back") : null, photo: await picture(s.photo), card: front.w < 300 }); }

  for (const m of made.filter((m) => !m.card || !a4)) { place(doc.addPage([m.front.w, m.front.h]), m.front, 0, 0, m.photo); if (m.back) place(doc.addPage([m.back.w, m.back.h]), m.back, 0, 0, null); }
  if (a4) for (const portrait of [false, true]) {
    const cards = made.filter((m) => m.card && m.front.w < m.front.h === portrait), w = portrait ? CARD.short : CARD.long, h = portrait ? CARD.long : CARD.short, cols = portrait ? 3 : 2, rows = portrait ? 3 : 5, gap = portrait ? 12 : 10;
    const x0 = (595.28 - cols * w - (cols - 1) * gap) / 2, y0 = (841.89 - rows * h - (rows - 1) * (portrait ? 12 : 8)) / 2, gy = portrait ? 12 : 8;
    for (let i = 0; i < cards.length; i += cols * rows) {
      const part = cards.slice(i, i + cols * rows), put = (page: PDFPage, side: "front" | "back") => part.forEach((m, j) => {
        // The backs go from right to left, so they are behind the right card when the paper is turned.
        const scene = m[side]; if (!scene) return;
        const c = side === "front" ? j % cols : cols - 1 - (j % cols), x = x0 + c * (w + gap), y = y0 + Math.floor(j / cols) * (h + gy);
        place(page, scene, x, y, m.photo);
        for (const [cx, cy, dx, dy] of [[x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1]]) for (const [ax, ay] of [[dx * 3.5, 0], [0, dy * 3.5]]) page.drawLine({ start: { x: cx + (ax ? dx * 0.8 : 0), y: 841.89 - cy - (ay ? dy * 0.8 : 0) }, end: { x: cx + ax, y: 841.89 - cy - ay }, thickness: 0.4, color: rgb(0.45, 0.5, 0.58) });
      });
      put(doc.addPage([595.28, 841.89]), "front"); if (part.some((m) => m.back)) put(doc.addPage([595.28, 841.89]), "back");
    }
  }
  return doc.save();
}
