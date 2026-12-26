import type { Font } from "@/lib/card-fonts";
import { kindOf, sentence, type Facts, type Look } from "@/lib/card-kinds";

/**
 * Draws a card or a certificate as a list of simple shapes. The same list becomes the picture on the screen and the PDF
 * (see card-out.ts), so what the office sees is exactly what is printed. Sizes are in points, from the left top corner.
 */
export type Shape =
  | { t: "path"; d: string; fill?: string; stroke?: string; sw?: number; o?: number }
  | { t: "text"; s: string; x: number; y: number; font: Font; size: number; color: string }
  | { t: "image"; what: "logo" | "photo" | "sign"; x: number; y: number; w: number; h: number; round?: boolean };
export type Measure = (font: Font, s: string) => number;
export type Scene = { w: number; h: number; shapes: Shape[]; /** So many shapes at the start are the same for every student */ base: number };
export type Institute = { name: string; address: string; phone: string; email: string; /** Where a roll number is checked, without https:// */ check: string; /** width / height, or null when there is none */ logo: number | null; sign: number | null; signName: string; signJob: string };
export type Paper = { look: Look; facts: Facts; date: string; photo: boolean; qr: { size: number; d: string } | null; institute: Institute };

const n = (v: number) => +v.toFixed(2);
const mix = (hex: string, to: number, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, "0")).join("")}`;
const INK = "#1b2536", SOFT = "#4c586b", WHITE = "#ffffff";

class Pen {
  shapes: Shape[] = [];
  base = 0;
  constructor(private measure: Measure) {}
  path(d: string, p: { fill?: string; stroke?: string; sw?: number; o?: number }) { this.shapes.push({ t: "path", d, ...p }); }
  rect(x: number, y: number, w: number, h: number, p: { fill?: string; stroke?: string; sw?: number; o?: number; r?: number }) {
    const { r = 0, ...rest } = p;
    this.path(r ? `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${r} ${r} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${r} ${r} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z` : `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`, rest);
  }
  circle(x: number, y: number, r: number, p: { fill?: string; stroke?: string; sw?: number; o?: number }) { this.path(`M${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x + r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x - r)} ${n(y)}Z`, p); }
  line(x1: number, y1: number, x2: number, y2: number, stroke: string, sw = 0.75, o?: number) { this.path(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`, { stroke, sw, o }); }
  width(font: Font, s: string, size: number) { return this.measure(font, s) * size; }
  /** The largest size at which the words fit. */
  fit(font: Font, s: string, size: number, max: number) { return Math.min(size, max / Math.max(0.01, this.measure(font, s))); }
  text(s: string, x: number, y: number, font: Font, size: number, color: string, align: "l" | "c" | "r" = "l") {
    if (!s) return;
    const w = align === "l" ? 0 : this.width(font, s, size);
    this.shapes.push({ t: "text", s, x: n(x - (align === "c" ? w / 2 : w)), y: n(y), font, size: n(size), color });
  }
  /** Cuts at the end with dots when even the smallest size is too wide. */
  short(font: Font, s: string, size: number, max: number) {
    if (this.width(font, s, size) <= max) return s;
    let t = s;
    while (t.length > 1 && this.width(font, `${t}...`, size) > max) t = t.slice(0, -1);
    return `${t.trimEnd()}...`;
  }
  /** Breaks words into lines; **bold** parts keep their weight. */
  wrap(s: string, size: number, max: number, plain: Font, bold: Font) {
    const words: { s: string; font: Font; glue: boolean }[] = [];
    s.split("**").forEach((part, i) => part.split(/([ \n\r\t]+)/).forEach((w) => { if (w.trim()) words.push({ s: w, font: i % 2 ? bold : plain, glue: false }); else if (w && words.length) words[words.length - 1].glue = true; }));
    const lines: { parts: { s: string; font: Font; w: number }[]; w: number }[] = [];
    let line: (typeof lines)[number] = { parts: [], w: 0 }, space = 0;
    const gap = this.width(plain, " ", size);
    for (const w of words) {
      const ww = this.width(w.font, w.s, size);
      if (line.parts.length && space && line.w + space + ww > max) { lines.push(line); line = { parts: [], w: 0 }; space = 0; }
      if (line.parts.length) line.w += space;
      line.parts.push({ s: w.s, font: w.font, w: space }); line.w += ww; space = w.glue ? gap : 0;
      if (line.parts.length === 1) line.parts[0].w = 0;
    }
    if (line.parts.length) lines.push(line);
    return lines;
  }
  /** Like wrap, but the lines are about equally long, so no single word is left alone. */
  even(s: string, size: number, max: number, plain: Font, bold: Font) {
    const best = this.wrap(s, size, max, plain, bold); let rows = best;
    for (let m = max * 0.96; m > max * 0.45; m *= 0.96) { const r = this.wrap(s, size, m, plain, bold); if (r.length > best.length || r.some((l) => l.w > m)) break; rows = r; }
    return rows;
  }
  lines(rows: ReturnType<Pen["wrap"]>, x: number, y: number, size: number, step: number, color: string, align: "l" | "c") {
    rows.forEach((row, i) => { let at = align === "c" ? x - row.w / 2 : x; for (const p of row.parts) { at += p.w; this.text(p.s, at, y + i * step, p.font, size, color); at += this.width(p.font, p.s, size); } });
  }
  qr(q: NonNullable<Paper["qr"]>, x: number, y: number, side: number, color: string) {
    // The white border is part of the code: without it a phone does not find it on a coloured card.
    this.rect(x, y, side, side, { fill: WHITE });
    const k = side / (q.size + 4);
    this.path(q.d.replace(/M(\d+) (\d+)h(\d+)/g, (_, a, b, c) => `M${n(x + (+a + 2) * k)} ${n(y + (+b + 2) * k)}h${n(+c * k)}v${n(k * 1.02)}h${n(-c * k)}z`), { fill: color });
  }
  logo(ratio: number | null, x: number, y: number, w: number, h: number, align: "l" | "c" = "c"): number {
    if (!ratio) return 0;
    const iw = Math.min(w, h * ratio), ih = iw / ratio;
    this.shapes.push({ t: "image", what: "logo", x: n(align === "c" ? x + (w - iw) / 2 : x), y: n(y + (h - ih) / 2), w: n(iw), h: n(ih) });
    return iw;
  }
}

const initials = (s: string) => s.split(/\s+/).filter((w) => /^[a-z]/i.test(w) && !/^(the|of|and)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

// ------------------------------------------------------------------------------------------------ certificates
type Area = { x: number; y: number; w: number; h: number; align: "l" | "c"; title: Font; name: Font; titleSize?: number; head?: boolean; /** The words start near the top, because a picture is above them */ high?: boolean; ink?: string; main?: string };

/** The words of a certificate, spread over the free area of a design. */
function words(p: Pen, d: Paper, a: Area, main: string) {
  p.base = p.shapes.length;
  const { facts: f, look, institute: i } = d, c = a.align === "c", ink = a.ink ?? INK, soft = a.ink ? a.ink : SOFT, accent = a.main ?? main;
  const x = c ? a.x + a.w / 2 : a.x, photoW = d.photo && look.photo ? 74 : 0;
  // A photo sits in the right top corner, so centred words keep the same free space on both sides.
  const topMax = a.w - (photoW ? (c ? 2 : 1) * (photoW + 14) : 0);
  if (photoW) { const px = a.x + a.w - photoW; p.rect(px - 2, a.y - 2, photoW + 4, 96, { fill: WHITE, stroke: accent, sw: 1 }); p.shapes.push({ t: "image", what: "photo", x: px, y: a.y, w: photoW, h: 92 }); }
  const footH = 76, k0 = a.h > 560 ? 1.18 : 1;
  const son = f.father ? `${f.gender === "MALE" ? "son of" : f.gender === "FEMALE" ? "daughter of" : "child of"} **${f.father}**, ` : "";
  const about = `${son}roll number **${f.roll}**`;
  const extra = ([["CNIC", f.cnic], ["Date of birth", f.dob], ["Joined", look.kind === "bonafide" ? "" : f.joined], ["Address", f.address]] as const).filter(([, v]) => v).map(([l, v]) => `${l} **${v!.replace(/ /g, "\u00a0")}**`);
  const build = (k: number) => {
    const rows: { h: number; gap: number; draw: (y: number) => void }[] = [];
    const add = (h: number, gap: number, draw: (y: number) => void) => rows.push({ h, gap, draw });
    if (a.head !== false) {
      if (i.logo) add(50 * k, 0, (y) => p.logo(i.logo, c ? x - 90 : x, y, 180, 50 * k, a.align));
      const s = p.fit("bold", i.name, 17 * k, topMax);
      add(s, i.logo ? 9 * k : 0, (y) => p.text(i.name, x, y + s * 0.8, "bold", s, accent, a.align));
    }
    const ts = p.fit(a.title, look.title, (a.titleSize ?? 38) * k, a.head === false || a.high ? topMax : a.w);
    add(ts * 0.8, 24 * k, (y) => p.text(look.title, x, y + ts * 0.74, a.title, ts, accent, a.align));
    add(12 * k, 20 * k, (y) => p.text("This is to certify that", x, y + 10 * k, "sans", 13.5 * k, soft, a.align));
    const ns = p.fit(a.name, f.name, (a.name === "script" ? 50 : 35) * k, a.w * 0.92), nw = Math.max(a.w * 0.5, Math.min(a.w, p.width(a.name, f.name, ns) + 40));
    add(ns * 0.78 + 11, 16 * k, (y) => { p.text(f.name, x, y + ns * 0.72, a.name, ns, ink, a.align); p.line(c ? x - nw / 2 : x, y + ns * 0.78 + 10, c ? x + nw / 2 : x + nw, y + ns * 0.78 + 10, accent, 0.9); });
    const bs = 14.5 * k, step = bs * 1.5, max = Math.min(a.w, 620);
    const r1 = p.wrap(about, bs, max, "sans", "bold"), r2 = p.even(sentence(look.kind, f, i.name, look.words), bs, max, "sans", "bold");
    add((r1.length + r2.length) * step - bs * 0.5, 14 * k, (y) => { p.lines(r1, x, y + bs * 0.75, bs, step, ink, a.align); p.lines(r2, x, y + bs * 0.75 + r1.length * step, bs, step, ink, a.align); });
    if (extra.length) { const es = 11.5 * k, r = p.even(extra.join(", "), es, max, "sans", "bold"); add(r.length * es * 1.5 - es * 0.5, 13 * k, (y) => p.lines(r, x, y + es * 0.75, es, es * 1.5, soft, a.align)); }
    return { rows, h: rows.reduce((t, r) => t + r.h + r.gap, 0) };
  };
  const room = a.h - footH - 14;
  let k = k0, b = build(k);
  while (b.h > room && k > 0.5) b = build((k -= 0.03));
  const gaps = b.rows.slice(1).reduce((t, r) => t + r.gap, 0), stretch = Math.min(1.7, 1 + Math.max(0, room - b.h) / Math.max(1, gaps) * 0.8);
  let y = a.y + Math.max(0, room - b.h - gaps * (stretch - 1)) * (a.high ? 0.2 : 0.5);
  b.rows.forEach((r, j) => { y += j ? r.gap * stretch : 0; r.draw(y); y += r.h; });

  // The last row: date, code, signature
  const bottom = a.y + a.h, lw = Math.min(170, a.w * 0.3), base = bottom - 26;
  p.text(d.date, a.x + lw / 2, base - 6, "bold", 13, ink, "c"); p.line(a.x, base, a.x + lw, base, soft, 0.8); p.text("Date", a.x + lw / 2, base + 14, "sans", 11.5, soft, "c");
  const sx = a.x + a.w - lw;
  if (i.sign) { const h = Math.min(44, (lw - 10) / i.sign), w = h * i.sign; p.shapes.push({ t: "image", what: "sign", x: n(sx + (lw - w) / 2), y: n(base - h - 1), w: n(w), h: n(h) }); }
  p.line(sx, base, sx + lw, base, soft, 0.8);
  const nm = i.signName || "Signature", s1 = p.fit(i.signName ? "bold" : "sans", nm, 12, lw);
  p.text(nm, sx + lw / 2, base + 14, i.signName ? "bold" : "sans", s1, i.signName ? ink : soft, "c");
  if (i.signJob) p.text(i.signJob, sx + lw / 2, base + 26, "sans", p.fit("sans", i.signJob, 11, lw), soft, "c");
  if (d.qr && look.qr) {
    const side = 52, mid = a.x + a.w / 2, cap = `Check the roll number at ${i.check}`, cs = p.fit("sans", cap, 8.5, a.w - lw * 2 - 16);
    p.qr(d.qr, mid - side / 2, bottom - side - 14, side, INK); p.text(cap, mid, bottom - 3, "sans", cs, soft, "c");
  }
}

const leaf = (x: number, y: number, r: number, turn: number) => { const c = Math.cos(turn), s = Math.sin(turn), q = (a: number, b: number) => `${n(x + a * c - b * s)} ${n(y + a * s + b * c)}`; return `M${q(0, 0)}Q${q(r * 0.45, -r * 0.42)} ${q(r, 0)}Q${q(r * 0.45, r * 0.42)} ${q(0, 0)}Z`; };
/** Two branches, open at the top. */
function laurel(p: Pen, x: number, y: number, r: number, color: string) {
  let d = "";
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const t = Math.PI / 2 + side * (0.16 + i * 0.265), px = x + r * Math.cos(t), py = y + r * Math.sin(t), dir = t + (side * Math.PI) / 2;
    d += leaf(px, py, r * 0.34, dir + side * 0.55) + leaf(px, py, r * 0.34, dir - side * 0.5);
  }
  p.path(d, { fill: color });
}
/** A round seal with teeth, and the logo or the first letters inside. */
function seal(p: Pen, d: Paper, x: number, y: number, r: number, main: string) {
  const pts = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2, q = i % 2 ? r : r * 0.93; return `${n(x + q * Math.cos(a))} ${n(y + q * Math.sin(a))}`; });
  p.path(`M${pts.join("L")}Z`, { fill: WHITE }); p.circle(x, y, r * 0.84, { stroke: main, sw: 1.2 });
  badge(p, d, x, y, r * 0.78, main);
}
function badge(p: Pen, d: Paper, x: number, y: number, r: number, main: string) {
  const q = d.institute.logo;
  if (q) { const w = (1.72 * r * q) / Math.hypot(q, 1), h = w / q; p.logo(q, x - w / 2, y - h / 2, w, h); }
  else { const s = initials(d.institute.name); p.text(s, x, y + r * 0.32, "serif", r * 0.9, main, "c"); }
}
/** The head of a design where the logo is somewhere else: only the name of the institute. */
const wavy = (x0: number, x1: number, y: number, amp: number, len: number, phase: number) => { let s = ""; const step = len / 8; for (let x = x0; x <= x1 + 0.01; x += step) s += `${s ? "L" : "M"}${n(x)} ${n(y + amp * Math.sin((x / len) * Math.PI * 2 + phase))}`; return s; };
const wavyV = (y0: number, y1: number, x: number, amp: number, len: number, phase: number) => { let s = ""; const step = len / 8; for (let y = y0; y <= y1 + 0.01; y += step) s += `${s ? "L" : "M"}${n(x + amp * Math.sin((y / len) * Math.PI * 2 + phase))} ${n(y)}`; return s; };

function certificate(p: Pen, d: Paper): [number, number] {
  const up = d.look.portrait, W = up ? 595.28 : 841.89, H = up ? 841.89 : 595.28, main = d.look.colour, deep = mix(main, 0, 0.3), pale = mix(main, 255, 0.88), light = mix(main, 255, 0.62), mid = mix(main, 255, 0.3);
  p.rect(0, 0, W, H, { fill: WHITE });
  const box = (x: number, y: number, o: Partial<Area> = {}): Area => ({ x, y, w: W - 2 * x, h: H - 2 * y, align: "c", title: "serif", name: "script", ...o });
  switch (d.look.design) {
    case "waves": {
      const s = up ? 0.8 : 0.9;
      p.path(`M${W} 0H${n(W - 430 * s)}C${n(W - 330 * s)} ${90 * s} ${n(W - 180 * s)} ${n(34 * s)} ${n(W - 120 * s)} ${130 * s}C${n(W - 84 * s)} ${190 * s} ${n(W - 30 * s)} ${170 * s} ${W} ${250 * s}Z`, { fill: pale });
      p.path(`M${W} 0H${n(W - 330 * s)}C${n(W - 250 * s)} ${66 * s} ${n(W - 140 * s)} ${n(20 * s)} ${n(W - 90 * s)} ${96 * s}C${n(W - 60 * s)} ${140 * s} ${n(W - 24 * s)} ${130 * s} ${W} ${186 * s}Z`, { fill: light });
      p.path(`M${W} 0H${n(W - 230 * s)}C${n(W - 170 * s)} ${44 * s} ${n(W - 96 * s)} ${n(12 * s)} ${n(W - 60 * s)} ${64 * s}C${n(W - 40 * s)} ${94 * s} ${n(W - 16 * s)} ${90 * s} ${W} ${124 * s}Z`, { fill: main });
      p.path(`M0 ${H}H${430 * s}C${330 * s} ${n(H - 70 * s)} ${190 * s} ${n(H - 22 * s)} ${120 * s} ${n(H - 100 * s)}C${84 * s} ${n(H - 150 * s)} ${30 * s} ${n(H - 140 * s)} 0 ${n(H - 210 * s)}Z`, { fill: pale });
      p.path(`M0 ${H}H${310 * s}C${240 * s} ${n(H - 46 * s)} ${140 * s} ${n(H - 12 * s)} ${88 * s} ${n(H - 66 * s)}C${60 * s} ${n(H - 100 * s)} ${24 * s} ${n(H - 96 * s)} 0 ${n(H - 146 * s)}Z`, { fill: light });
      p.path(`M0 ${H}H${200 * s}C${150 * s} ${n(H - 28 * s)} ${90 * s} ${n(H - 6 * s)} ${56 * s} ${n(H - 40 * s)}C${38 * s} ${n(H - 62 * s)} ${16 * s} ${n(H - 60 * s)} 0 ${n(H - 92 * s)}Z`, { fill: main });
      words(p, d, box(up ? 62 : 96, up ? 96 : 50, { title: "serif" }), main); break;
    }
    case "ribbon": {
      const b = up ? 92 : 168, x = b * 0.5;
      p.rect(0, 0, b, H, { fill: main }); p.rect(b, 0, 5, H, { fill: light }); p.rect(b + 9, 0, 1.5, H, { fill: light });
      const r = up ? 40 : 62, y = up ? 110 : 128;
      p.path(`M${n(x - r * 0.55)} ${y}V${n(y + r * 2.3)}L${n(x)} ${n(y + r * 1.9)}L${n(x + r * 0.55)} ${n(y + r * 2.3)}V${y}Z`, { fill: deep });
      seal(p, d, x, y, r, main);
      words(p, { ...d, institute: { ...d.institute, logo: null } }, { x: b + (up ? 38 : 56), y: up ? 74 : 54, w: W - b - (up ? 78 : 112), h: H - (up ? 130 : 98), align: "l", title: "serif", name: "script" }, main); break;
    }
    case "corners": {
      const s = up ? 0.66 : 0.8, tri = (fx: boolean, fy: boolean) => { const q = (x: number, y: number) => `${n(fx ? W - x * s : x * s)} ${n(fy ? H - y * s : y * s)}`;
        p.path(`M${q(0, 0)}L${q(190, 0)}L${q(0, 190)}Z`, { fill: main }); p.path(`M${q(206, 0)}L${q(228, 0)}L${q(0, 228)}L${q(0, 206)}Z`, { fill: light }); p.path(`M${q(0, 100)}L${q(90, 190)}L${q(0, 280)}Z`, { fill: deep }); };
      tri(false, false); tri(true, true);
      p.rect(20, 20, W - 40, H - 40, { stroke: light, sw: 1 });
      words(p, d, box(up ? 66 : 128, up ? 118 : 56, { title: "wide", name: "serif", titleSize: 30 }), main); break;
    }
    case "fine": {
      const m = 22, band = 22, inX = m + band;
      for (let i = 0; i < 6; i++) { const ph = (i * Math.PI) / 3, thin = mix(main, 255, 0.25);
        p.path(wavy(m, W - m, m + band / 2, band / 2, (W - 2 * m) / (up ? 14 : 20), ph), { stroke: thin, sw: 0.45 }); p.path(wavy(m, W - m, H - m - band / 2, band / 2, (W - 2 * m) / (up ? 14 : 20), ph), { stroke: thin, sw: 0.45 });
        p.path(wavyV(m, H - m, m + band / 2, band / 2, (H - 2 * m) / (up ? 20 : 14), ph), { stroke: thin, sw: 0.45 }); p.path(wavyV(m, H - m, W - m - band / 2, band / 2, (H - 2 * m) / (up ? 20 : 14), ph), { stroke: thin, sw: 0.45 }); }
      p.rect(m - 3, m - 3, W - 2 * m + 6, H - 2 * m + 6, { stroke: main, sw: 1.4 }); p.rect(inX + 2, inX + 2, W - 2 * inX - 4, H - 2 * inX - 4, { stroke: main, sw: 1.4 });
      for (const x of [m + band / 2, W - m - band / 2]) for (const y of [m + band / 2, H - m - band / 2]) { p.rect(x - 14, y - 14, 28, 28, { fill: WHITE, stroke: main, sw: 1.4 }); p.path([0, 1, 2, 3].map((q) => leaf(x, y, 11, (q * Math.PI) / 2 + Math.PI / 4)).join(""), { fill: main }); }
      const R = Math.min(W, H) * 0.3; for (let j = 0; j < 4; j++) { const pts = Array.from({ length: 181 }, (_, q) => { const t = (q / 180) * Math.PI * 2, r = R * (0.78 + 0.2 * Math.sin(12 * t + (j * Math.PI) / 2)); return `${n(W / 2 + r * Math.cos(t))} ${n(H / 2 + r * Math.sin(t))}`; }); p.path(`M${pts.join("L")}Z`, { stroke: mix(main, 255, 0.86), sw: 0.6 }); }
      words(p, d, box(up ? 72 : 92, up ? 78 : 62), main); break;
    }
    case "laurel": {
      p.rect(0, 0, W, H, { fill: pale }); const c = 26, m = 24;
      const notch = (q: number, r: number) => `M${q + r} ${q}H${n(W - q - r)}A${r} ${r} 0 0 0 ${n(W - q)} ${q + r}V${n(H - q - r)}A${r} ${r} 0 0 0 ${n(W - q - r)} ${n(H - q)}H${q + r}A${r} ${r} 0 0 0 ${q} ${n(H - q - r)}V${q + r}A${r} ${r} 0 0 0 ${q + r} ${q}Z`;
      p.path(notch(m, c), { fill: WHITE, stroke: main, sw: 1.8 }); p.path(notch(m + 7, c), { stroke: light, sw: 0.8 });
      const r = up ? 52 : 44, y = m + (up ? 92 : 68); laurel(p, W / 2, y, r, main); badge(p, d, W / 2, y - 2, r * 0.74, main);
      const top = y + r + (up ? 24 : 12);
      words(p, { ...d, institute: { ...d.institute, logo: null } }, { ...box(up ? 70 : 96, 0), y: top, h: H - top - (up ? 58 : 44), titleSize: 34, high: true }, main); break;
    }
    case "crown": {
      const h = up ? 190 : 146, dip = up ? 46 : 40;
      p.path(`M0 0H${W}V${h - 12}Q${W / 2} ${h + dip * 2 - 12 + 14} 0 ${h - 12}Z`, { fill: light }); p.path(`M0 0H${W}V${h - 24}Q${W / 2} ${h + dip * 2 - 24} 0 ${h - 24}Z`, { fill: main });
      const s = p.fit("bold", d.institute.name, 22, W - 90); p.text(d.institute.name, W / 2, up ? 62 : 44, "bold", s, WHITE, "c");
      const r = up ? 50 : 42, y = h + dip - 24 - (up ? 14 : 14); p.circle(W / 2, y, r + 5, { fill: light }); p.circle(W / 2, y, r, { fill: WHITE }); badge(p, d, W / 2, y, r * 0.86, main);
      const top = y + r + (up ? 30 : 16); p.rect(0, H - 12, W, 12, { fill: main }); p.rect(0, H - 16, W, 2, { fill: light });
      words(p, d, { ...box(up ? 60 : 84, 0), y: top, h: H - top - (up ? 60 : 36), head: false, high: true, titleSize: 34 }, main); break;
    }
    case "modern": {
      p.rect(0, 0, W, 10, { fill: main });
      const s = up ? 190 : 230; for (let i = 0; i < 6; i++) p.circle(W, 10, s - i * 32, { stroke: i % 2 ? light : pale, sw: 16 });
      p.rect(0, 0, W, 10, { fill: main }); p.rect(0, H - 10, W, 10, { fill: main });
      words(p, d, { x: up ? 58 : 76, y: up ? 66 : 48, w: W - (up ? 116 : 152), h: H - (up ? 118 : 86), align: "l", title: "wide", name: "serif", titleSize: up ? 30 : 34 }, main); break;
    }
    case "steps": {
      const b = up ? 18 : 26, t = up ? 0.72 : 0.9, bar = (x: number, h: number, c: string, top: boolean) => p.rect(x, top ? 0 : H - h, b, h, { fill: c });
      const list = [150, 118, 88, 60, 34, 14];
      list.forEach((h, i) => { const c = [deep, main, mix(main, 255, 0.2), mid, light, pale][i]; bar(i * b, h * t, c, true); bar(W - (i + 1) * b, h * t, c, false); });
      p.line(b * 6 + 14, 18, W - 24, 18, light, 1); p.line(W - 24, 18, W - 24, H - 150 * t - 14, light, 1); p.line(24, H - 18, W - b * 6 - 14, H - 18, light, 1); p.line(24, 150 * t + 14, 24, H - 18, light, 1);
      words(p, d, box(up ? 62 : 104, up ? 112 : 48, { title: "serif", name: "serif", titleSize: 34, h: up ? H - 228 : H - 96 }), main); break;
    }
    case "royal": {
      p.rect(0, 0, W, H, { fill: main }); p.rect(16, 16, W - 32, H - 32, { stroke: light, sw: 0.9 }); p.rect(26, 26, W - 52, H - 52, { fill: WHITE });
      const s = 74, cut = (fx: boolean, fy: boolean) => { const q = (x: number, y: number) => `${n(fx ? W - x : x)} ${n(fy ? H - y : y)}`; p.path(`M${q(26, 26)}L${q(26 + s, 26)}Q${q(26 + s * 0.42, 26 + s * 0.42)} ${q(26, 26 + s)}Z`, { fill: main }); p.path(`M${q(36 + s, 32)}Q${q(32 + s * 0.52, 32 + s * 0.52)} ${q(32, 36 + s)}`, { stroke: main, sw: 1.2 }); p.path([0.18, 0.52, 0.86].map((t) => leaf(fx ? W - 34 : 34, fy ? H - 34 : 34, 30, (fx ? Math.PI : 0) + (fx === fy ? 1 : -1) * (t * Math.PI) / 2)).join(""), { fill: light }); };
      cut(false, false); cut(true, false); cut(false, true); cut(true, true);
      words(p, d, box(up ? 70 : 104, up ? 96 : 54), main); break;
    }
    default: {
      p.rect(18, 18, W - 36, H - 36, { stroke: main, sw: 5 }); p.rect(27, 27, W - 54, H - 54, { stroke: main, sw: 0.9 });
      const q = 58; for (const fx of [false, true]) for (const fy of [false, true]) { const at = (x: number, y: number) => `${n(fx ? W - x : x)} ${n(fy ? H - y : y)}`;
        p.path(`M${at(27, 27 + q)}C${at(27 + q * 0.62, 27 + q)} ${at(27 + q, 27 + q * 0.62)} ${at(27 + q, 27)}`, { stroke: main, sw: 0.9 }); p.path(`M${at(27, 27 + q + 8)}C${at(27 + q * 0.7, 27 + q + 8)} ${at(27 + q + 8, 27 + q * 0.7)} ${at(27 + q + 8, 27)}`, { stroke: light, sw: 0.9 });
        const cx = fx ? W - 32 : 32, cy = fy ? H - 32 : 32, dir = Math.atan2(fy ? -1 : 1, fx ? -1 : 1); p.path(leaf(cx, cy, 44, dir) + leaf(cx, cy, 33, dir - 0.52) + leaf(cx, cy, 33, dir + 0.52), { fill: main }); }
      words(p, d, box(up ? 70 : 104, up ? 86 : 52), main);
    }
  }
  return [W, H];
}

// ------------------------------------------------------------------------------------------------ cards
/** A bank card size: 85.6 by 54 mm. */
export const CARD = { long: 242.65, short: 153.07 };
type CardArea = { x: number; y: number; w: number; h: number; ink?: string; soft?: string; name?: string; center?: boolean };

const rowsOf = (f: Facts) => ([["Father", f.father], ["Course", f.course], ["CNIC", f.cnic], ["Born", f.dob], ["Phone", f.phone], ["Guardian", f.emergency], ["Joined", f.joined], ["Valid until", f.valid], ["Address", f.address]] as const).filter((r): r is [typeof r[0], string] => Boolean(r[1]));

/** Name, roll number and the ticked information, as large as they fit. */
function details(p: Pen, d: Paper, a: CardArea, main: string) {
  const f = d.facts, ink = a.ink ?? INK, soft = a.soft ?? SOFT, list: [string, string][] = [["Roll no.", f.roll], ...rowsOf(f)];
  const cx = a.x + a.w / 2, ns = p.fit("bold", f.name, 13.5, a.w), nameS = p.short("bold", f.name, Math.max(8.5, ns), a.w), nz = Math.max(8.5, ns);
  p.text(nameS, a.center ? cx : a.x, a.y + nz * 0.76, "bold", nz, a.name ?? main, a.center ? "c" : "l");
  const top = a.y + nz + 4.5, room = a.y + a.h - top;
  let size = 8.4, made: { label: string; lines: string[] }[] = [], lab = 0;
  for (; size >= 4.6; size -= 0.2) {
    lab = Math.max(...list.map(([l]) => p.width("sans", l, size))) + 5;
    made = list.map(([label, v]) => { const rows = p.wrap(v, size, a.w - lab, "bold", "bold").map((r) => r.parts.map((q, i) => (i && q.w ? " " : "") + q.s).join("")); return { label, lines: rows.slice(0, label === "Address" || label === "Course" ? 2 : 1) }; });
    const cut = list.some(([label, v], i) => made[i].lines.join(" ").length < v.length || made[i].lines.some((l) => p.width("bold", l, size) > a.w - lab));
    if (made.reduce((t, m) => t + m.lines.length, 0) * size * 1.3 <= room && (!cut || size < 6)) break;
  }
  const step = Math.min(size * 1.55, room / made.reduce((t, m) => t + m.lines.length, 0));
  let y = top + size * 0.78;
  for (const m of made) { p.text(m.label, a.x, y, "sans", size, soft); m.lines.forEach((l) => { p.text(p.short("bold", l, size, a.w - lab), a.x + lab, y, "bold", size, ink); y += step; }); }
}
function photo(p: Pen, d: Paper, x: number, y: number, w: number, h: number, main: string, border = WHITE) {
  p.rect(x - 1.6, y - 1.6, w + 3.2, h + 3.2, { fill: border });
  if (d.photo) { p.shapes.push({ t: "image", what: "photo", x: n(x), y: n(y), w: n(w), h: n(h) }); return; }
  p.rect(x, y, w, h, { fill: mix(main, 255, 0.88) });
  const c = x + w / 2; p.circle(c, y + h * 0.38, w * 0.19, { fill: mix(main, 255, 0.62) }); p.path(`M${n(x + w * 0.14)} ${n(y + h)}C${n(x + w * 0.14)} ${n(y + h * 0.66)} ${n(x + w * 0.86)} ${n(y + h * 0.66)} ${n(x + w * 0.86)} ${n(y + h)}Z`, { fill: mix(main, 255, 0.62) });
}
/** Logo on a white plate and the name of the institute beside it. */
function head(p: Pen, d: Paper, x: number, y: number, w: number, h: number, color: string, sub: string | null, plate: boolean, center = false) {
  const q = d.institute.logo, lw = q ? Math.min(w * 0.36, h * q) : 0, off = q ? lw + (plate ? 9 : 6) : 0;
  const max = w - off, name = d.institute.name;
  let size = 11, rows: ReturnType<Pen["wrap"]> = [];
  for (; size > 5; size -= 0.25) { rows = p.wrap(name, size, max, "bold", "bold"); if (rows.length <= 2 && rows.every((r) => r.w <= max) && rows.length * size * 1.12 + (sub ? size * 0.85 : 0) <= h + 2) break; }
  const block = Math.max(...rows.map((r) => r.w)), left = center ? x + (w - off - block) / 2 : x, th = rows.length * size * 1.12 + (sub ? size * 0.9 : 0);
  if (q) { if (plate) p.rect(left - 1, y - 1.5, lw + 5, h + 3, { fill: WHITE, r: 2.5 }); p.logo(q, plate ? left + 1.5 : left, y, lw, h); }
  const ty = y + (h - th) / 2 + size * 0.86; p.lines(rows, left + off, ty, size, size * 1.12, color, "l");
  if (sub) p.text(sub, left + off, ty + rows.length * size * 1.12 - size * 0.08, "sans", Math.min(size * 0.78, p.fit("sans", sub, 7.6, max)), color);
}

function card(p: Pen, d: Paper): [number, number] {
  const up = d.look.portrait, W = up ? CARD.short : CARD.long, H = up ? CARD.long : CARD.short, main = d.look.colour, deep = mix(main, 0, 0.3), pale = mix(main, 255, 0.9), light = mix(main, 255, 0.62), title = d.look.title;
  const qr = d.look.qr ? d.qr : null, pic = d.look.photo;
  p.rect(0, 0, W, H, { fill: WHITE });
  /** Photo, words and code in the free part of the card. */
  const body = (top: number, bottom: number, o: { left?: number; right?: number; ink?: string; soft?: string; name?: string; border?: string; pw?: number } = {}) => {
    const l = o.left ?? 10, r = W - (o.right ?? 10);
    if (up) {
      const pw = pic ? o.pw ?? 52 : 0, ph = pw * 1.24; let y = top;
      if (pic) { const px = qr ? l + 6 : (l + r - pw) / 2; photo(p, d, px, y, pw, ph, main, o.border ?? light); if (qr) p.qr(qr, r - 50, y + ph - 48, 46, INK); y += ph + 8; }
      else if (qr) { p.qr(qr, (l + r - 40) / 2, y, 40, INK); y += 46; }
      details(p, d, { x: l, y, w: r - l, h: bottom - y, ink: o.ink, soft: o.soft, name: o.name, center: true }, main);
    } else {
      const pw = pic ? o.pw ?? 52 : 0, qs = qr ? 40 : 0; if (pic) photo(p, d, l + 1.6, top + 1.6, pw, pw * 1.24, main, o.border ?? light);
      const x = l + (pw ? pw + 11 : 0); if (qr) p.qr(qr, r - qs, bottom - qs, qs, INK);
      details(p, d, { x, y: top, w: r - x - (qs ? qs + 5 : 0), h: bottom - top, ink: o.ink, soft: o.soft, name: o.name }, main);
    }
  };
  const tag = (y: number, h: number, fill: string, color: string) => { p.rect(0, y, W, h, { fill }); p.text(title, W / 2, y + h * 0.5 + 2.9, "bold", p.fit("bold", title, 8.4, W - 16), color, "c"); };
  switch (d.look.design) {
    case "wave": {
      const h = up ? 58 : 44; p.path(`M0 0H${W}V${h}C${n(W * 0.76)} ${h + 16} ${n(W * 0.6)} ${h - 12} ${n(W * 0.36)} ${h + 1}C${n(W * 0.2)} ${h + 9} ${n(W * 0.1)} ${h + 6} 0 ${h - 2}Z`, { fill: light }); p.path(`M0 0H${W}V${h - 6}C${n(W * 0.76)} ${h + 9} ${n(W * 0.6)} ${h - 18} ${n(W * 0.36)} ${h - 6}C${n(W * 0.2)} ${h + 2} ${n(W * 0.1)} ${h} 0 ${h - 8}Z`, { fill: main });
      head(p, d, 10, 8, W - 20, up ? 32 : 25, WHITE, title, true); p.path(`M0 ${H}H${W}V${n(H - 8)}C${n(W * 0.7)} ${n(H - 1)} ${n(W * 0.4)} ${n(H - 12)} 0 ${n(H - 3)}Z`, { fill: main });
      body(h + (up ? 14 : 13), H - 12); break;
    }
    case "side": {
      if (up) { p.rect(0, 0, 15, H, { fill: main }); p.rect(15, 0, 2.5, H, { fill: light }); head(p, d, 25, 11, W - 34, 30, main, title, false); body(52, H - 10, { left: 25, right: 9, pw: 50 }); }
      else { const b = 74; p.rect(0, 0, b, H, { fill: main }); p.rect(b, 0, 2.5, H, { fill: light }); const q = d.institute.logo;
        if (pic) { photo(p, d, 11, 13, 52, 64.5, main); if (qr) p.qr(qr, 16, H - 54, 42, INK); } else if (qr) p.qr(qr, 9, 44, 56, INK); else if (q) { p.rect(9, 48, 56, 56, { fill: WHITE, r: 3 }); p.logo(q, 13, 52, 48, 48); }
        head(p, d, b + 12, 11, W - b - 22, 25, main, title, false); p.line(b + 12, 42, W - 10, 42, light, 0.8); details(p, d, { x: b + 12, y: 49, w: W - b - 22, h: H - 58 }, main); }
      break;
    }
    case "slant": {
      const h = up ? 62 : 46; p.path(`M0 0H${W}V${n(h * 0.62)}L0 ${h + 6}Z`, { fill: light }); p.path(`M0 0H${W}V${n(h * 0.5)}L0 ${h}Z`, { fill: main }); p.path(`M0 0H${n(W * 0.42)}L0 ${n(h * 0.9)}Z`, { fill: deep, o: 0.35 });
      head(p, d, 10, 7, W - (up ? 20 : 60), up ? 28 : 24, WHITE, title, true);
      p.path(`M${W} ${H}H${n(W * 0.45)}L${W} ${n(H - 11)}Z`, { fill: main }); body(h + 11, H - 13); break;
    }
    case "plain": {
      p.rect(0, 0, W, 5, { fill: main }); head(p, d, 10, 13, W - 20, up ? 30 : 24, main, title, false); const y = up ? 50 : 43; p.line(10, y, W - 10, y, light, 0.8); body(y + 8, H - 9); break;
    }
    case "solid": {
      p.rect(0, 0, W, H, { fill: main }); for (let i = 0; i < 5; i++) p.circle(W, up ? H * 0.42 : 0, 46 + i * 24, { stroke: mix(main, 255, 0.12), sw: 9 });
      head(p, d, 10, 10, W - 20, up ? 30 : 25, WHITE, title, true); body(up ? 52 : 46, H - 10, { ink: WHITE, soft: mix(main, 255, 0.86), name: WHITE, border: WHITE }); break;
    }
    case "arch": {
      if (up) { p.path(`M0 0H${W}V78Q${W / 2} 116 0 78Z`, { fill: light }); p.path(`M0 0H${W}V73Q${W / 2} 110 0 73Z`, { fill: main }); head(p, d, 10, 9, W - 20, 26, WHITE, title, true, true); body(48, H - 15, { border: WHITE, pw: 54 }); p.rect(0, H - 7, W, 7, { fill: main }); }
      else { p.path(`M0 0H56Q92 ${H / 2} 56 ${H}H0Z`, { fill: light }); p.path(`M0 0H50Q86 ${H / 2} 50 ${H}H0Z`, { fill: main }); head(p, d, 90, 10, W - 100, 25, main, title, false); const q = d.institute.logo;
        if (pic) photo(p, d, 14, 44, 52, 64.5, main); else if (q) { p.circle(37, H / 2, 29, { fill: WHITE }); badge(p, d, 37, H / 2, 26, main); }
        if (qr) p.qr(qr, W - 49, H - 49, 40, INK); details(p, d, { x: 90, y: 45, w: W - 99 - (qr ? 44 : 0), h: H - 54 }, main); }
      break;
    }
    case "lines": {
      p.rect(0, 0, W, H, { fill: pale }); for (let i = 0; i < 9; i++) p.path(wavy(0, W * 1.1, H - 14, 8, W * 0.9, i * 0.32), { stroke: light, sw: 0.5 });
      p.rect(5, 5, W - 10, H - 10, { stroke: main, sw: 1.1, r: 5 }); head(p, d, 13, 12, W - 26, up ? 30 : 24, main, title, false); body(up ? 50 : 44, H - (up ? 20 : 13), { left: 13, right: 12, border: main }); break;
    }
    default: {
      const h = up ? 44 : 35; p.rect(0, 0, W, h, { fill: main }); head(p, d, 10, 6, W - 20, h - 12, WHITE, null, true); tag(h, 13, light, deep); p.rect(0, H - 6, W, 6, { fill: main }); body(h + 21, H - 12);
    }
  }
  return [W, H];
}

/** The other side of a card: where to bring it back, and the signature. */
function back(p: Pen, d: Paper): [number, number] {
  const up = d.look.portrait, W = up ? CARD.short : CARD.long, H = up ? CARD.long : CARD.short, main = d.look.colour, light = mix(main, 255, 0.62), i = d.institute, m = W / 2;
  p.rect(0, 0, W, H, { fill: WHITE }); p.rect(0, 0, W, up ? 12 : 9, { fill: main }); p.rect(0, H - 6, W, 6, { fill: main });
  let y = up ? 28 : 15;
  if (i.logo) { p.logo(i.logo, m - 45, y, 90, up ? 40 : 22); y += up ? 48 : 26; }
  const ns = p.fit("bold", i.name, 11, W - 24); p.text(i.name, m, y + ns * 0.76, "bold", ns, main, "c"); y += ns + 5;
  const say = (s: string, size: number, bold = false, color = SOFT) => { const r = p.wrap(s, size, W - 26, bold ? "bold" : "sans", "bold").slice(0, 3); p.lines(r, m, y + size * 0.76, size, size * 1.32, color, "c"); y += r.length * size * 1.32 + (up ? 5 : 2.5); };
  if (i.address) say(i.address, 7.6); if (i.phone || i.email) say([i.phone, i.email].filter(Boolean).join(", "), 7.6);
  if (up) y += 8; p.line(m - 26, y, m + 26, y, light, 0.8); y += up ? 9 : 5;
  say("If you find this card, please give it back to the institute.", 7.6, true, INK); say(`Check the roll number at ${i.check}`, 7.2);
  const base = H - 21, w = 88; if (i.sign) { const h = Math.max(8, Math.min(up ? 34 : 20, (w - 6) / i.sign, base - y - 1)), sw = h * i.sign; p.shapes.push({ t: "image", what: "sign", x: n(m - sw / 2), y: n(base - h - 0.5), w: n(sw), h: n(h) }); }
  p.line(m - w / 2, base, m + w / 2, base, SOFT, 0.6); const s = [i.signName, i.signJob].filter(Boolean).join(", ") || "Signature"; p.text(s, m, base + 8.5, "sans", p.fit("sans", s, 7.4, W - 24), SOFT, "c");
  return [W, H];
}

export function draw(d: Paper, measure: Measure, side: "front" | "back" = "front"): Scene {
  const p = new Pen(measure), [w, h] = side === "back" ? back(p, d) : kindOf(d.look.kind)?.group === "card" ? card(p, d) : certificate(p, d);
  return { w, h, shapes: p.shapes, base: p.base };
}
