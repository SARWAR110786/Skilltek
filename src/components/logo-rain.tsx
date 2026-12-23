"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { MotionValue } from "motion/react";
import { toolLogo } from "@/lib/ai-tools";
import { edge, RIM, W } from "@/lib/umbrella-shape";

/** Office, coding, design, study and AI tools, mixed so that each kind is always on screen. */
const NAMES = [
  "Microsoft Word", "ChatGPT", "Python", "Canva AI", "Microsoft Excel", "Gemini", "HTML", "YouTube", "Microsoft PowerPoint", "Claude", "Photoshop", "GitHub", "Google", "n8n", "JavaScript", "Figma AI", "WordPress", "Perplexity",
  "Visual Studio Code", "Google Classroom", "CSS", "Suno", "Illustrator", "LinkedIn", "React", "Midjourney", "Google Drive", "Premiere Pro", "DeepSeek", "Udemy", "Android", "CapCut", "Google Ads", "GitHub Copilot", "Windows", "ElevenLabs",
  "Khan Academy", "WhatsApp", "Notion AI", "MySQL", "Google Analytics", "Zapier", "Microsoft Teams", "Duolingo", "PHP", "Lovable", "TikTok", "Grammarly", "Node.js", "Fiverr", "Runway", "Zoom", "Docker", "Upwork", "Microsoft Access", "Microsoft Copilot", "Adobe Firefly", "HuggingChat",
];

type Tile = { img: HTMLCanvasElement; x: number; y: number; vx: number; vy: number; a: number; spin: number; age: number; wait: number };

/**
 * Logos of the tools students learn fall, land on the umbrella and slide off. Decoration only.
 * It stops when it is off screen, when the visitor presses stop, and shows one still picture for people who ask for less motion.
 */
export function LogoRain({ canopy, tilt, stopped }: { canopy: RefObject<HTMLDivElement | null>; tilt: MotionValue<number>; stopped: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const off = useRef(stopped);
  useEffect(() => { off.current = stopped; }, [stopped]);

  useEffect(() => {
    const cv = ref.current, box = cv?.parentElement, ctx = cv?.getContext("2d");
    if (!cv || !box || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, devicePixelRatio || 1);
    let vw = 0, vh = 0, cx = 0, cy = 0, s = 1, r = 26, raf = 0, last = 0, seen = true, next = 0;
    const mouse = { x: -999, y: -999 };
    const tiles: Tile[] = [];
    let pictures: HTMLCanvasElement[] = [], turn = 0;

    const measure = () => {
      const b = box.getBoundingClientRect(), c = canopy.current;
      if (!c) return;
      vw = b.width; vh = b.height;
      cv.width = vw * dpr; cv.height = vh * dpr;
      let l = 0, t = 0;
      for (let e: HTMLElement | null = c; e && e !== box; e = e.offsetParent as HTMLElement | null) { l += e.offsetLeft; t += e.offsetTop; }
      s = c.offsetWidth / W; cx = l; cy = t; r = Math.max(15, Math.min(28, 28 * s + 4));
    };
    const spawn = (t: Tile) => {
      const mid = cx + (W / 2) * s, wide = vw > 1100;
      t.img = pictures[turn++ % pictures.length]; t.age = 0; t.spin = 0; t.a = (Math.random() - 0.5) * 0.8; t.vy = 0;
      if (!wide || next++ % 3 === 0) { t.x = mid + (Math.random() - 0.5) * 120 * s; t.y = cy - r * 1.6; t.vx = (Math.random() - 0.5) * 1.6; }
      else {
        const left = next % 2 === 0, lane = Math.max(0, (vw - 860) / 2 - cx - r * 3.4);
        t.x = left ? cx + r + Math.random() * lane : vw - cx - r - Math.random() * lane; t.y = 118 + Math.random() * 40; t.vx = 0;
      }
    };
    const step = (k: number) => {
      const rot = (tilt.get() * Math.PI) / 180, px = cx + (W / 2) * s, py = cy + 120 * s, c = Math.cos(rot), n = Math.sin(rot);
      for (const t of tiles) {
        if (t.wait > 0) { t.wait -= k; if (t.wait <= 0) spawn(t); continue; }
        t.age += k; t.vy += 0.16 * k;
        const mx = t.x - mouse.x, my = t.y - mouse.y, md = Math.hypot(mx, my);
        if (md < 110 && md > 1) { const f = ((110 - md) / 110) * 0.9 * k; t.vx += (mx / md) * f; t.vy += (my / md) * f; }
        t.x += t.vx * k; t.y += t.vy * k; t.a += t.spin * k;
        // Into the umbrella's own space, so logos follow it when it leans.
        const dx = t.x - px, dy = t.y - py, lx = (dx * c + dy * n) / s + W / 2, ly = (-dx * n + dy * c) / s + 120;
        if (lx > 0 && lx < W && ly < RIM + 10) {
          const slope = Math.max(-6, Math.min(6, (edge(lx + 1) - edge(lx - 1)) / 2)), m = Math.hypot(1, slope);
          const gap = ((edge(lx) - ly) * s) / m;
          if (gap < r) {
            const ux = slope / m, uy = -1 / m, nx = ux * c - uy * n, ny = ux * n + uy * c, push = Math.min(r - gap, 9);
            t.x += nx * push; t.y += ny * push;
            const into = t.vx * nx + t.vy * ny;
            if (into < 0) { t.vx -= nx * into * 1.32; t.vy -= ny * into * 1.32; }
            t.spin = ((t.vx * -ny + t.vy * nx) / r) * 0.9;
          }
        }
      }
      for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) {
        const a = tiles[i], b = tiles[j];
        if (a.wait > 0 || b.wait > 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), o = 2 * r - d;
        if (o > 0 && d > 0.1) { const ux = dx / d, uy = dy / d; a.x -= (ux * o) / 2; a.y -= (uy * o) / 2; b.x += (ux * o) / 2; b.y += (uy * o) / 2; a.vx -= ux * 0.12; b.vx += ux * 0.12; }
      }
      for (const t of tiles) if (t.wait <= 0 && (t.y > cy + (RIM + 330) * s + 60 || t.x < -60 || t.x > vw + 60)) t.wait = 20 + Math.random() * 120;
    };
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh);
      const end = cy + RIM * s;
      for (const t of tiles) {
        if (t.wait > 0) continue;
        const grow = Math.min(1, t.age / 16), size = r * 2.5 * (0.4 + 0.6 * grow);
        ctx.globalAlpha = Math.max(0, Math.min(grow, 1 - (t.y - end) / (300 * s + 50)));
        ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a); ctx.drawImage(t.img, -size / 2, -size / 2, size, size); ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const k = Math.min(2.5, (now - last) / 16.7); last = now;
      if (!seen || off.current) return;
      step(k); draw();
    };
    const tile = (im: HTMLImageElement) => {
      const c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = c.height = 160;
      g.shadowColor = "rgba(5,24,84,.35)"; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = "#fff"; g.beginPath(); g.roundRect(16, 16, 128, 128, 34); g.fill();
      g.shadowColor = "transparent"; g.clip(); g.drawImage(im, 32, 32, 96, 96); return c;
    };

    measure();
    let live = true;
    Promise.all(NAMES.map((name) => new Promise<HTMLCanvasElement | null>((ok) => { const im = new Image(); im.onload = () => ok(tile(im)); im.onerror = () => ok(null); im.src = toolLogo(name)!; }))).then((all) => {
      if (!live) return;
      pictures = all.filter((p) => p !== null);
      if (!pictures.length) return;
      for (let i = 0; i < (vw > 1100 ? 26 : 12); i++) tiles.push({ img: pictures[0], x: 0, y: 0, vx: 0, vy: 0, a: 0, spin: 0, age: 0, wait: 40 + i * 22 });
      if (still) { for (let i = 0; i < 260; i++) step(1); draw(); } else { last = performance.now(); raf = requestAnimationFrame(loop); }
    });
    const ro = new ResizeObserver(measure); ro.observe(box);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(box);
    const move = (e: PointerEvent) => { const b = box.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; };
    const out = () => { mouse.x = mouse.y = -999; };
    box.addEventListener("pointermove", move); box.addEventListener("pointerleave", out);
    return () => { live = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); box.removeEventListener("pointermove", move); box.removeEventListener("pointerleave", out); };
  }, [canopy, tilt]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
