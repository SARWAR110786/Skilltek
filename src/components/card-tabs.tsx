"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const TABS = [["/admin/cards", "Cards"], ["/admin/cards/certificates", "Certificates"], ["/admin/cards/issued", "Issued"], ["/admin/cards/photos", "Student photos"]] as const;

export function CardTabs({ path }: { path: string }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current, tab = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && tab) nav.scrollLeft = tab.offsetLeft - nav.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={row} aria-label="Cards and certificates" className="no-scrollbar mb-5 flex gap-6 overflow-x-auto border-b border-slate-300">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === path ? "page" : undefined} className={cn("-mb-px flex min-h-11 items-center whitespace-nowrap border-b-2 font-semibold transition-colors", href === path ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900")}>{label}</Link>
      ))}
    </nav>
  );
}
