"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { CATEGORIES, toolsIn } from "@/lib/free-tools";
import { TOOL_ICONS } from "@/components/free-tools/icons";
import { cn } from "@/lib/utils";

/** "Free Tools" in the navbar: a mega menu that opens on hover (or click / keyboard) */
export function ToolsMenu({ active, clear }: { active: boolean; clear?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <Link
        href="/free-tools"
        onClick={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        aria-expanded={open}
        className={cn(
          "relative inline-flex items-center gap-1 whitespace-nowrap py-3",
          active ? "text-brand-600 underline decoration-2 underline-offset-8" : clear ? "text-white" : "text-slate-900 hover:text-brand-600",
        )}
      >
        Free tools
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </Link>

      <div
        className={cn(
          "absolute left-1/2 top-full w-[min(860px,92vw)] -translate-x-1/2 pt-3 transition duration-200",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      >
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_70px_-20px_rgb(11_42_91/0.45)] ring-1 ring-slate-200">
          <div className="grid gap-1 p-4 md:grid-cols-3">
            {CATEGORIES.map((c) => (
              <div key={c.id}>
                <p className="px-2 pb-2 pt-1 text-base font-semibold text-slate-600">{c.name}</p>
                <ul>
                  {toolsIn(c.id).map((t) => {
                    const Icon = TOOL_ICONS[t.icon];
                    return (
                      <li key={t.slug}>
                        <Link
                          href={`/free-tools/${t.slug}`}
                          onClick={() => setOpen(false)}
                          className="group flex items-center gap-3 rounded-lg px-2 py-1.5 text-base text-slate-900 transition hover:bg-brand-50 hover:text-brand-700"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate">{t.name}</span>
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
            className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 hover:text-brand-700"
          >
            See all free tools
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
