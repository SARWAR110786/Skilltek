import type { ReactNode } from "react";
import { GORES } from "@/lib/umbrella-shape";

/** The blue band at the top of each portal's first page. The umbrella of the website opens over its right side. */
export function PortalCover({ title, line, children }: { title: string; line?: ReactNode; children?: ReactNode }) {
  return (
    <section className="on-dark relative isolate flex min-h-32 flex-wrap items-center justify-between gap-x-8 gap-y-5 overflow-hidden rounded-xl bg-brand-600 px-5 py-6 text-white sm:px-7">
      <svg viewBox="0 0 1200 268" aria-hidden="true" className="pointer-events-none absolute -right-[16%] top-5 -z-10 w-[86%] min-w-[560px] sm:-right-[6%] sm:w-[58%]">
        {GORES.map((d, i) => <path key={d} d={d} fill="#fff" opacity={i % 2 ? 0.16 : 0.08} />)}
      </svg>
      <div>
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.015em] sm:text-[38px]">{title}</h1>
        {line && <p className="mt-0.5 text-lg text-white">{line}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </section>
  );
}

/** A share of 100 as a ring, with the number inside. */
export function Ring({ value, size = 104 }: { value: number; size?: number }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#d9ebff" strokeWidth="11" />
        {value > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke="#0a5fe0" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(c * Math.min(100, value)) / 100} ${c}`} />}
      </svg>
      <span className="text-xl font-semibold tabular-nums text-slate-900">{value}%</span>
    </span>
  );
}

export const coverButton = "inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-semibold transition-colors";
export const coverMain = `${coverButton} bg-white text-brand-700 hover:bg-brand-100`;
export const coverSide = `${coverButton} border border-white/60 bg-brand-600 text-white hover:bg-brand-700`;
