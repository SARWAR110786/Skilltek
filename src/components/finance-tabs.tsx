import Link from "next/link";
import { BarChart3, FileText, Receipt } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "challans", href: "/admin/challans", label: "Challans", icon: FileText },
  { key: "expenses", href: "/admin/expenses", label: "Expenses", icon: Receipt },
  { key: "reports", href: "/admin/reports", label: "Monthly report", icon: BarChart3 },
] as const;

export function FinanceTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav className="no-scrollbar mb-5 flex gap-6 overflow-x-auto border-b border-slate-300">
      {TABS.map((t) => {
        const Icon = t.icon;
        return (
          <Link
            key={t.key}
            href={t.href}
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
