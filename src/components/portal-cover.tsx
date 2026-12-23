import type { ReactNode } from "react";

/** The first line of a portal: who it is for, and what they do most. */
export function PortalCover({ title, line, children }: { title: string; line?: ReactNode; children?: ReactNode }) {
  return (
    <section className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pb-1">
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em] text-slate-900 sm:text-[34px]">{title}</h1>
        {line && <p className="mt-0.5 text-lg text-slate-600">{line}</p>}
      </div>
      {children && <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">{children}</div>}
    </section>
  );
}

/** A share of 100 as a ring, with the number inside. */
export function Ring({ value, size = 104 }: { value: number; size?: number }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e1e5ea" strokeWidth="9" />
        {value > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke="#0a5fe0" strokeWidth="9" strokeDasharray={`${(c * Math.min(100, value)) / 100} ${c}`} />}
      </svg>
      <span className="text-xl font-semibold tabular-nums text-slate-900">{value}%</span>
    </span>
  );
}

const coverButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-center font-semibold leading-tight sm:px-4 max-sm:[&>svg]:hidden transition-colors";
export const coverMain = `${coverButton} bg-brand-600 text-white hover:bg-brand-700`;
export const coverSide = `${coverButton} border border-slate-300 bg-white text-slate-700 hover:border-brand-400 hover:text-brand-700`;
