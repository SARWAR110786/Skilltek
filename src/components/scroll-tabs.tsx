"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** A row of tabs. When they do not fit, arrows at the sides slide to the hidden ones, and the open tab is brought into view. */
export function ScrollTabs({ label, active, children }: { label: string; active: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null), [side, setSide] = useState({ left: false, right: false });
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const tab = el.querySelector<HTMLElement>("[aria-current]");
    if (tab) { const a = tab.getBoundingClientRect(), b = el.getBoundingClientRect(); el.scrollLeft += a.left - b.left - (b.width - a.width) / 2; }
    const check = () => setSide({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    check();
    el.addEventListener("scroll", check, { passive: true });
    const seen = new ResizeObserver(check);
    seen.observe(el);
    return () => { el.removeEventListener("scroll", check); seen.disconnect(); };
  }, [active]);
  const slide = (d: number) => { const el = row.current; if (el) el.scrollBy({ left: d * Math.max(140, el.clientWidth * 0.6), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const scrolls = side.left || side.right;
  // The tabs fade out at the side that has more, and the arrows stand beside the row, never on a tab.
  // 21st-review-disable-next-line design-hardcoded-color -- mask alpha only, no colour is drawn
  const fade = `linear-gradient(to right, ${side.left ? "transparent 0, #000 32px" : "#000 0"}, ${side.right ? "#000 calc(100% - 32px), transparent 100%" : "#000 100%"})`;
  const arrow = "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition-colors hover:border-brand-500 hover:text-brand-700 disabled:cursor-default disabled:opacity-35 disabled:hover:border-slate-300 disabled:hover:text-slate-700";
  return (
    <nav aria-label={label} className="mb-5 flex items-center gap-2">
      {/* For the mouse and fingers. With the keyboard every tab is reached by Tab, and it scrolls into view by itself. */}
      {scrolls && <button type="button" tabIndex={-1} aria-hidden="true" disabled={!side.left} onClick={() => slide(-1)} className={arrow}><ChevronLeft className="h-5 w-5" /></button>}
      <div ref={row} className="no-scrollbar flex min-w-0 flex-1 gap-6 overflow-x-auto border-b border-slate-300" style={{ maskImage: fade, WebkitMaskImage: fade }}>{children}</div>
      {scrolls && <button type="button" tabIndex={-1} aria-hidden="true" disabled={!side.right} onClick={() => slide(1)} className={arrow}><ChevronRight className="h-5 w-5" /></button>}
    </nav>
  );
}
