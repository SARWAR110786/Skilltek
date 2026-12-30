"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The extra actions of a page or a row, behind one "More" button, so only the main
 * actions are in view. The items are ordinary links and buttons: the menu only
 * places them. A confirm or a form opened from the menu keeps it open until it closes.
 */
export function MoreMenu({ label = "More", title, compact = false, children, className }: { label?: string; title?: string; compact?: boolean; children: ReactNode; className?: string }) {
  const id = `more-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Nothing allowed inside (a staff login that may not delete): no button at all.
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const p = panel.current, b = button.current;
    if (!p || !b) return;
    if (!p.querySelector("a[href], button")) { setEmpty(true); return; }
    const isOpen = () => p.matches(":popover-open");
    const place = () => {
      const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
      const left = Math.min(Math.max(8, r.right - w), innerWidth - w - 8);
      let top = r.bottom + 6;
      if (top + h > innerHeight - 8 && r.top - h - 6 >= 8) top = r.top - h - 6;
      p.style.left = `${Math.round(left)}px`;
      p.style.top = `${Math.round(Math.max(8, top))}px`;
      p.dataset.placed = "";
    };
    const close = () => { if (isOpen() && !p.querySelector("dialog[open]")) p.hidePopover(); };
    const onToggle = (e: Event) => {
      const now = (e as ToggleEvent).newState === "open";
      setOpen(now);
      if (now) { place(); p.querySelector<HTMLElement>("a[href], button:not([disabled])")?.focus(); }
      else delete p.dataset.placed;
    };
    // A link was followed: close. A confirm or a form opens its own window inside; close when that closes.
    const onClick = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest("a[href]"); if (a && !a.closest("dialog")) setTimeout(close, 0); };
    const onDialogClose = () => setTimeout(close, 0);
    const onMove = (e: Event) => { if (isOpen() && !p.contains(e.target as Node) && !p.querySelector("dialog[open]")) place(); };
    p.addEventListener("toggle", onToggle);
    p.addEventListener("click", onClick);
    p.addEventListener("close", onDialogClose, true);
    addEventListener("resize", close);
    addEventListener("scroll", onMove, true);
    return () => {
      p.removeEventListener("toggle", onToggle);
      p.removeEventListener("click", onClick);
      p.removeEventListener("close", onDialogClose, true);
      removeEventListener("resize", close);
      removeEventListener("scroll", onMove, true);
    };
  }, []);

  return (
    <>
      <button ref={button} type="button" popoverTarget={id} aria-expanded={open} aria-controls={id} aria-label={compact ? (title ?? label) : title} hidden={empty} className={cn("btn-row more-button", compact && "btn-bin more-icon", className)}>
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />{!compact && <> {label}</>}
      </button>
      <div ref={panel} id={id} popover="auto" className="more-panel" aria-label={title ?? label}>{children}</div>
    </>
  );
}
