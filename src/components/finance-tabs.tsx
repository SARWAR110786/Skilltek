"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { FileText, Mail, Receipt, Users, Wallet } from "lucide-react";
import { useMayOpen } from "@/components/access";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "challans", href: "/admin/challans", label: "Challans", icon: FileText },
  { key: "expenses", href: "/admin/expenses", label: "Expenses", icon: Receipt },
  { key: "salaries", href: "/admin/salaries", label: "Salaries", icon: Wallet },
  { key: "people", href: "/admin/salaries/people", label: "People and pay", icon: Users },
  { key: "letters", href: "/admin/letters", label: "Employee letters", icon: Mail },
] as const;

export function FinanceTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  // On a phone the row is wider than the screen: bring the open tab into view.
  const may = useMayOpen();
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current, tab = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && tab) nav.scrollLeft = tab.offsetLeft - nav.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
  }, [active]);
  return (
    <nav ref={row} aria-label="HR and finance" className="no-scrollbar mb-5 flex gap-6 overflow-x-auto border-b border-slate-300">
      {TABS.filter((t) => may(t.href)).map((t) => {
        const Icon = t.icon;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={t.key === active ? "page" : undefined}
            className={cn(
              "-mb-px flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 font-semibold transition-colors",
              t.key === active
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-slate-600 hover:text-slate-900",
            )}
          >
            <Icon className="h-4 w-4 max-sm:hidden" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
