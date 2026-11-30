/**
 * Pip's face: a 19 × 14 LED matrix on a 164 × 124 screen. Two eyes, each a 7 × 9 bitmap, at columns 2 and 10.
 * bitmap() lights a matrix for one expression (shifted by the gaze), drawLED() cross-fades two matrices dot by dot.
 * Dot colours are SkillTek's indigo / sky.
 */
export const TAU = Math.PI * 2;
export const cl = (v: number) => Math.min(1, Math.max(0, v));
export const L = (a: number, b: number, k: number) => a + (b - a) * k;
export const sm = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const hash = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export const COLS = 19;
export const ROWS = 14;
const PITCH = 8;
const DOT = 5.4;
const RADIUS = 1.8;
const GLOW_R = 4.2;
const OX = (164 - (COLS - 1) * PITCH) / 2;
const OY = (124 - (ROWS - 1) * PITCH) / 2;
export const SCREEN = { w: 164, h: 124, dpr: 2 };

export type Tone = "normal" | "error" | "success";
const UNLIT = "rgba(255,255,255,.05)";
const LIT: Record<Tone, (v: number) => string> = {
  normal: (v) => `rgba(224,231,255,${v})`,
  error: (v) => `rgba(255,214,210,${v})`,
  success: (v) => `rgba(224,242,254,${v})`,
};
const GLOW: Record<Tone, (v: number) => string> = {
  normal: (v) => `rgba(129,140,248,${v * 0.85})`,
  error: (v) => `rgba(244,63,94,${v * 0.85})`,
  success: (v) => `rgba(56,189,248,${v * 0.85})`,
};

export type Expr = "idle" | "blink" | "read" | "star" | "heart" | "happy" | "sleepy" | "shy" | "cross" | "load" | "off" | "ouch";

const E: Record<Exclude<Expr, "load">, string[]> = {
  idle: ["..###..", ".#####.", "#######", "#######", "#######", "#######", ".#####.", "..###..", "......."],
  blink: [".......", ".......", ".......", ".......", "#######", ".......", ".......", ".......", "......."],
  read: [".......", ".......", ".......", ".#####.", "#######", "#######", ".#####.", ".......", "......."],
  star: ["...#...", "...#...", "..###..", "#######", "..###..", "..#.#..", ".#...#.", ".......", "......."],
  heart: [".......", ".##.##.", "#######", "#######", ".#####.", "..###..", "...#...", ".......", "......."],
  happy: [".......", ".......", "..###..", ".#...#.", "#.....#", ".......", ".......", ".......", "......."],
  sleepy: [".......", ".......", ".......", ".......", ".......", "#######", ".#####.", ".......", "......."],
  shy: [".......", ".......", ".......", ".......", ".#####.", "#######", ".......", ".......", "......."],
  cross: ["#.....#", ".#...#.", "..#.#..", "...#...", "..#.#..", ".#...#.", "#.....#", ".......", "......."],
  off: [".......", ".......", ".......", ".......", ".......", ".......", ".......", ".......", "......."],
  // squeezed shut, > on the left eye (the right eye mirrors it into <)
  ouch: [".......", "##.....", "..##...", "....###", "..##...", "##.....", ".......", ".......", "......."],
};
const RING: [number, number][] = [
  [3, 1],
  [5, 2],
  [6, 4],
  [5, 6],
  [3, 7],
  [1, 6],
  [0, 4],
  [1, 2],
];
const EYE_COLS = [2, 10];

export function bitmap(name: Expr, gx: number, gy: number, t: number, mask?: [number, number]) {
  const g = new Float32Array(COLS * ROWS);
  EYE_COLS.forEach((ex, ei) => {
    if (mask && mask[ei]) return;
    if (name == "load") {
      RING.forEach(([c, r], j) => {
        const ph = (((j / 8 - t * 1.6) % 1) + 1) % 1;
        g[(3 + r) * COLS + ex + c] = 0.25 + 0.75 * Math.pow(1 - ph, 3);
      });
      return;
    }
    const b = E[name];
    const mirror = name == "ouch" && ei == 1;
    for (let r = 0; r < 9; r++)
      for (let c = 0; c < 7; c++)
        if (b[r][mirror ? 6 - c : c] == "#") {
          const x = ex + c + gx,
            y = 2 + r + gy;
          if (x >= 0 && x < COLS && y >= 0 && y < ROWS) g[y * COLS + x] = 1;
        }
  });
  return g;
}

/** A rounded dot (plain square on browsers without roundRect) */
function dot(c: CanvasRenderingContext2D, x: number, y: number) {
  c.beginPath();
  if (typeof c.roundRect == "function") c.roundRect(x, y, DOT, DOT, RADIUS);
  else c.rect(x, y, DOT, DOT);
  c.fill();
}

export function drawLED(
  led: CanvasRenderingContext2D,
  glow: CanvasRenderingContext2D,
  A: Float32Array,
  B: Float32Array,
  k: number,
  tone: Tone,
) {
  [led, glow].forEach((c) => {
    c.setTransform(SCREEN.dpr, 0, 0, SCREEN.dpr, 0, 0);
    c.clearRect(0, 0, SCREEN.w, SCREEN.h);
  });
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x,
        kk = sm(cl((k - hash(i) * 0.4) / 0.6)),
        v = L(A[i], B[i], kk),
        px = OX + x * PITCH,
        py = OY + y * PITCH;
      led.fillStyle = UNLIT;
      dot(led, px - DOT / 2, py - DOT / 2);
      if (v > 0.01) {
        led.fillStyle = LIT[tone](v);
        dot(led, px - DOT / 2, py - DOT / 2);
        glow.fillStyle = GLOW[tone](v);
        glow.beginPath();
        glow.arc(px, py, GLOW_R, 0, TAU);
        glow.fill();
      }
    }
}

const FIXED: Expr[] = ["sleepy", "happy", "heart", "star", "load", "shy", "cross", "ouch"];
export const free = (n: Expr) => !FIXED.includes(n);
