"use client";

import Link from "next/link";
import { ScrollTabs } from "@/components/scroll-tabs";
import { cn } from "@/lib/utils";

const TABS = [["/admin/cards", "Cards"], ["/admin/cards/certificates", "Certificates"], ["/admin/cards/issued", "Issued"], ["/admin/cards/photos", "Student photos"]] as const;

export function CardTabs({ path }: { path: string }) {
  return (
    <ScrollTabs label="Cards and certificates" active={path}>
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === path ? "page" : undefined} className={cn("-mb-px flex min-h-11 items-center whitespace-nowrap border-b-2 font-semibold transition-colors", href === path ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900")}>{label}</Link>
      ))}
    </ScrollTabs>
  );
}
