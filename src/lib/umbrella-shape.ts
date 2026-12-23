/** The umbrella, as numbers: the drawing and the falling logos use the same curve, so logos land exactly on it. */
export const W = 1200;
export const RIM = 268;
const TOP = 22;
const RISE = RIM - TOP;

/** Height of the canopy's outer edge at x. */
export function edge(x: number) {
  const u = Math.min(1, Math.abs((x - W / 2) / (W / 2)));
  return TOP + RISE * (1 - Math.pow(1 - Math.pow(u, 2.1), 0.72));
}
/** Half width of the canopy, 0 to 1, at depth h (0 is the tip, 1 is the rim). */
const width = (h: number) => Math.pow(1 - Math.pow(1 - h, 1 / 0.72), 1 / 2.1);

const SEAMS = [-1, -0.77, -0.29, 0.29, 0.77, 1];
const n = (v: number) => v.toFixed(1);
const seam = (k: number) => Array.from({ length: 25 }, (_, i) => { const h = Math.pow(i / 24, 2.6); return [W / 2 + (W / 2) * k * width(h), TOP + RISE * h] as const; });

export const GORES = SEAMS.slice(0, -1).map((k, i) => {
  const a = seam(k), b = seam(SEAMS[i + 1]).reverse();
  const [ax] = a[24], [bx] = b[0];
  return `M${a.map((p) => p.map(n).join(" ")).join("L")}Q${n((ax + bx) / 2)} ${RIM - 62} ${n(bx)} ${RIM}L${b.slice(1).map((p) => p.map(n).join(" ")).join("L")}Z`;
});
export const RIBS = SEAMS.slice(1, -1).map((k) => `M${seam(k).map((p) => p.map(n).join(" ")).join("L")}`);
