"use client";

import { motion } from "motion/react";

const PATHS: [RegExp, string[], [number, number][]][] = [
  [/web|develop|program|python|app/i, ["M20 34H220V166H20Z", "M20 60H220", "M44 86H104", "M44 108H132", "M60 130H118", "M150 86H196V142H150Z"], [[34, 47], [48, 47], [62, 47]]],
  [/\bai\b|agent|automation(?!.*office)|data/i, ["M50 100C90 100 80 46 120 46", "M50 100C90 100 80 154 120 154", "M120 46C160 46 150 100 190 100", "M120 154C160 154 150 100 190 100", "M50 100H190"], [[50, 100], [120, 46], [120, 100], [120, 154], [190, 100]]],
  [/graphic|design|video|editing/i, ["M30 158C60 20 180 20 210 158", "M30 158V70", "M210 158V70", "M92 55H148", "M120 55V100"], [[30, 158], [210, 158], [30, 70], [210, 70], [92, 55], [148, 55]]],
  [/market|seo|social|commerce/i, ["M24 164H220", "M24 164V34", "M36 144L82 112L120 126L164 72L212 44", "M184 42L212 44L206 72"], [[82, 112], [120, 126], [164, 72]]],
  [/office|computer|excel|typing|information tech/i, ["M26 36H214V164H26Z", "M26 68H214", "M26 100H214", "M26 132H214", "M88 36V164", "M151 36V164"], [[120, 84], [182, 116], [57, 148]]],
];
const OTHER: (typeof PATHS)[number] = [/./, ["M120 34C70 36 34 70 26 120Q58 100 88 120Q104 96 152 120Q182 100 214 120C206 70 170 36 120 34Z", "M120 24V34", "M120 108V156C120 172 98 172 98 156"], []];

/** A line drawing for each kind of course. It draws itself when its panel opens. */
export function CourseArt({ title, on }: { title: string; on: boolean }) {
  const office = /office|information tech/i.test(title);
  const [, lines, dots] = (office ? PATHS[4] : PATHS.find(([r]) => r.test(title))) ?? OTHER;
  return (
    <svg viewBox="0 0 240 190" aria-hidden="true" className="h-full w-full overflow-visible" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {lines.map((d, i) => <motion.path key={`${d}${on}`} d={d} initial={{ pathLength: on ? 0 : 1 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.15 + i * 0.09, ease: [0.3, 0.7, 0.2, 1] }} />)}
      {dots.map(([x, y], i) => <motion.circle key={`${x}${y}${on}`} cx={x} cy={y} r="6" fill="currentColor" stroke="none" initial={{ scale: on ? 0 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.55 + i * 0.09 }} style={{ transformOrigin: `${x}px ${y}px` }} />)}
    </svg>
  );
}
