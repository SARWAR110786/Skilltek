"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Library,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Trophy,
  Users,
  Wallet,
  Video,
  X,
} from "lucide-react";
import { SignOut } from "@/components/ask";
import { Logo } from "@/components/logo";
import { cn, initials } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  students: Users,
  teachers: GraduationCap,
  courses: BookOpen,
  attendance: CalendarCheck,
  notices: Bell,
  enquiries: MessageSquare,
  settings: Settings,
  challans: FileText,
  quiz: ListChecks,
  quizbank: Library,
  assignments: ClipboardList,
  finance: Wallet,
  performance: Trophy,
  assessment: ClipboardCheck,
  stories: Video,
  activity: History,
};

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  /** Extra path prefixes that should also highlight this item. */
  match?: string[];
  /** Small heading shown above this item, where a new group of pages starts. */
  group?: string;
};

export function DashboardShell({
  user,
  nav,
  roleLabel,
  children,
}: {
  user: { name: string; email: string };
  nav: NavItem[];
  roleLabel: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // A portal's root link ("/admin", "/teacher", "/student") is only
  // active on that exact page; deeper links also match their sub-pages.
  const isActive = (item: NavItem) =>
    [item.href, ...(item.match ?? [])].some(
      (p) => pathname === p || (p.split("/").length > 2 && pathname.startsWith(p + "/")),
    );

  const signOut = (
    <SignOut className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/10 hover:text-white">
      <LogOut className="h-5 w-5" />
    </SignOut>
  );

  const sidebar = (
    <div className="on-dark side flex h-full flex-col text-white">
      <Link href="/" className="flex h-18 shrink-0 items-center px-6" aria-label="Institute website">
        <Logo className="h-7 w-auto" />
      </Link>
      <nav aria-label={`${roleLabel} portal`} className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
        {nav.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard;
          const active = isActive(item);
          return (
            <div key={item.href}>
              {item.group && <p className="px-3 pb-1 pt-4 text-sm text-white/60">{item.group}</p>}
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  "mb-px flex min-h-11 items-center gap-3 rounded-lg px-3 text-base lg:min-h-10 transition-colors",
                  active ? "bg-brand-600 font-semibold text-white" : "text-white/85 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {item.label}
              </Link>
            </div>
          );
        })}
      </nav>
      <div className="flex items-center gap-3 border-t border-white/15 px-4 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 font-semibold text-white">
          {initials(user.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="truncate text-sm text-white/70">{roleLabel}</p>
        </div>
        {signOut}
      </div>
    </div>
  );

  // On a phone the first four pages are one tap away; the rest are under Menu.
  const quick = nav.slice(0, 4);
  const tab = (active: boolean) =>
    cn("flex min-h-17 flex-col items-center justify-center gap-1 text-xs", active ? "font-semibold text-brand-700" : "text-slate-600");
  const tabIcon = (active: boolean) =>
    cn("flex h-8 w-14 items-center justify-center rounded-full transition-colors", active && "bg-brand-600 text-white");

  return (
    <div className="portal flex min-h-screen">
      <aside className="hidden w-62 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[86vw] max-w-80">
            <button
              autoFocus
              className="absolute right-3 top-5 z-10 flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-white/10"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <X className="h-6 w-6" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="on-dark sticky top-0 z-30 flex h-16 items-center justify-between bg-slate-950 pl-5 pr-2 text-white lg:hidden">
          <Link href={nav[0].href} aria-label="Overview" className="py-3">
            <Logo className="h-6 w-auto" />
          </Link>
          {signOut}
        </header>
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pb-30 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-7">{children}</main>
      </div>

      <nav
        aria-label="Quick links"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {quick.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard;
          const active = isActive(item);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={tab(active)}>
              <span className={tabIcon(active)}><Icon className="h-5 w-5" /></span>
              <span className="max-w-full truncate px-0.5">{item.label}</span>
            </Link>
          );
        })}
        <button onClick={() => setOpen(true)} aria-expanded={open} className={tab(!quick.some(isActive))}>
          <span className={tabIcon(!quick.some(isActive))}><Menu className="h-5 w-5" /></span>
          Menu
        </button>
      </nav>
    </div>
  );
}
