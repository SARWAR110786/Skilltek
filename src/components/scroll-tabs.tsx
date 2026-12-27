"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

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
  // The tabs fade out under an arrow, so it is clear that there are more.
  // 21st-review-disable-next-line design-hardcoded-color -- mask alpha only, no colour is drawn
  const fade = `linear-gradient(to right, ${side.left ? "transparent 0, #000 56px" : "#000 0"}, ${side.right ? "#000 calc(100% - 56px), transparent 100%" : "#000 100%"})`;
  const arrow = "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow-sm transition-colors hover:border-brand-500 hover:text-brand-700";
  return (
    <nav aria-label={label} className="relative mb-5">
      <div ref={row} className="no-scrollbar flex gap-6 overflow-x-auto border-b border-slate-300" style={{ maskImage: fade, WebkitMaskImage: fade }}>{children}</div>
      {/* For the mouse and fingers. With the keyboard every tab is reached by Tab, and it scrolls into view by itself. */}
      {side.left && <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => slide(-1)} className={cn(arrow, "left-0")}><ChevronLeft className="h-5 w-5" /></button>}
      {side.right && <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => slide(1)} className={cn(arrow, "right-0")}><ChevronRight className="h-5 w-5" /></button>}
    </nav>
  );
}
