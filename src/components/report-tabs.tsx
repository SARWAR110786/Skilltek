"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useMayOpen } from "@/components/access";
import { cn } from "@/lib/utils";

const TABS = [["/admin/reports", "Finance"], ["/admin/reports/students", "Students"], ["/admin/reports/attendance", "Attendance"], ["/admin/reports/assignments", "Assignments"], ["/admin/reports/assessments", "Assessments"], ["/admin/reports/quizzes", "Quizzes"]] as const;

/** The month and the class stay the same when another report is opened. */
export function ReportTabs({ path }: { path: string }) {
  const row = useRef<HTMLElement>(null), now = useSearchParams(), may = useMayOpen();
  const keep = new URLSearchParams(); for (const k of ["year", "month", "course"]) { const v = now.get(k); if (v) keep.set(k, v); }
  useEffect(() => {
    const nav = row.current, tab = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && tab) nav.scrollLeft = tab.offsetLeft - nav.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={row} aria-label="Reports" className="no-scrollbar mb-5 flex gap-6 overflow-x-auto border-b border-slate-300">
      {TABS.filter(([href]) => may(href)).map(([href, label]) => (
        <Link key={href} href={keep.size ? `${href}?${keep}` : href} aria-current={href === path ? "page" : undefined} className={cn("-mb-px flex min-h-11 items-center whitespace-nowrap border-b-2 font-semibold transition-colors", href === path ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900")}>{label}</Link>
      ))}
    </nav>
  );
}
