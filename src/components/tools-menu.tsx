"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { CATEGORIES, toolsIn } from "@/lib/free-tools";
import { CATEGORY_TILE, TOOL_ICONS } from "@/components/free-tools/icons";
import { cn } from "@/lib/utils";

/** "Free Tools" in the navbar: a mega menu that opens on hover (or click / keyboard) */
export function ToolsMenu({ active }: { active: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <Link
        href="/free-tools"
        onClick={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        aria-expanded={open}
        className={cn(
          "relative inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-2 text-sm font-medium transition-colors xl:px-3",
          active || open ? "text-white" : "text-slate-300 hover:text-white",
        )}
      >
        Free Tools
        <span className="hidden rounded bg-emerald-500/20 px-1 text-[9px] font-bold uppercase text-emerald-300 2xl:inline">Free</span>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
        {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-brand-500" />}
      </Link>

      <div
        className={cn(
          "absolute left-1/2 top-full w-[min(860px,92vw)] -translate-x-1/2 pt-3 transition duration-200",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      >
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/95 shadow-2xl shadow-black/50 backdrop-blur-xl">
          <div className="grid gap-1 p-4 md:grid-cols-3">
            {CATEGORIES.map((c) => (
              <div key={c.id}>
                <p className="px-2 pb-2 pt-1 text-xs font-semibold uppercase tracking-widest text-slate-500">{c.name}</p>
                <ul>
                  {toolsIn(c.id).map((t) => {
                    const Icon = TOOL_ICONS[t.icon];
                    return (
                      <li key={t.slug}>
                        <Link
                          href={`/free-tools/${t.slug}`}
                          onClick={() => setOpen(false)}
                          className="group flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm text-slate-300 transition hover:translate-x-0.5 hover:bg-white/[0.06] hover:text-white"
                        >
                          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-md bg-gradient-to-br ${CATEGORY_TILE[t.category]} text-white opacity-90 transition group-hover:scale-110 group-hover:opacity-100`}>
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate">{t.name}</span>
                          {t.badge && <span className="ml-auto rounded bg-white/10 px-1.5 text-[9px] font-bold uppercase text-slate-300">{t.badge}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <Link
            href="/free-tools"
            onClick={() => setOpen(false)}
            className="flex items-center justify-between border-t border-white/10 bg-white/[0.03] px-6 py-3 text-sm font-semibold text-brand-300 transition hover:bg-white/[0.06] hover:text-brand-200"
          >
            See all free tools — no sign-up, files stay on your device
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
