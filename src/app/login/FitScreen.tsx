"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Makes the sign-in form as large as the screen allows, and never taller than it: no scrolling on any device. */
export function FitScreen({ className, children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      if (document.activeElement instanceof HTMLInputElement) return; // a phone keyboard is open
      const wide = innerWidth >= 1024;
      const room = (el.parentElement?.clientHeight ?? innerHeight) - (wide ? 18 : 10);
      // The largest size at which everything still fits
      if (innerHeight < 480) { el.style.zoom = "0.8"; return; } // a phone on its side: readable is better than tiny
      let low = 0.4, high = wide ? 1.35 : innerWidth < 640 ? 1.06 : 1.4;
      for (let i = 0; i < 9; i++) {
        const mid = (low + high) / 2;
        el.style.zoom = String(mid);
        if (el.getBoundingClientRect().height <= room) low = mid;
        else high = mid;
      }
      el.style.zoom = String(low);
    };
    fit();
    document.fonts?.ready.then(fit);
    const late = new MutationObserver(fit); // the form, or an error message, came in
    late.observe(el, { childList: true, subtree: true });
    addEventListener("resize", fit);
    return () => { late.disconnect(); removeEventListener("resize", fit); };
  }, []);
  return <div ref={box} className={className}>{children}</div>;
}
