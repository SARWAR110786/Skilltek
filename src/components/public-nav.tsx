"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { ToolsMenu } from "@/components/tools-menu";
import { INSTITUTE } from "@/lib/institute";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/courses", label: "Courses" },
  { href: "/admissions", label: "Admission" },
  { href: "/ai-tools", label: "AI tools" },
  { href: "/free-tools", label: "Free tools" },
  { href: "/testimonials", label: "Stories" },
  { href: "/verify", label: "Verify status" },
  { href: "/about", label: "About" },
];
const MORE = [
  { href: "/download", label: "Get the app" },
  { href: "/admissions#contact", label: "Contact" },
];

/** On the home page the menu sits on the blue sky and turns white once the page scrolls. */
export function PublicNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const on = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const [top, setTop] = useState(true);
  useEffect(() => {
    const read = () => setTop(scrollY < 24);
    read();
    addEventListener("scroll", read, { passive: true });
    return () => removeEventListener("scroll", read);
  }, []);
  const clear = pathname === "/" && top && !open;
  return (
    <>
      <header className={cn("sticky top-0 z-40 transition-colors duration-300", clear ? "on-dark text-white" : "bg-white text-slate-900 shadow-[0_1px_0_rgb(17_19_24/0.08)]")}>
        <div className="mx-auto flex h-20 max-w-[1280px] items-center gap-3 px-5 sm:px-8">
          <Link href="/" aria-label={`${INSTITUTE.name} home`} className="mr-auto flex h-16 items-center gap-3 lg:h-20">
            <Logo className="h-[22px] w-auto lg:h-7" onBlue={clear} />
            <span className="font-display text-xl font-semibold leading-none lg:text-2xl">Institute</span>
          </Link>
          <nav className="hidden items-stretch gap-5 whitespace-nowrap text-[17px] font-medium lg:flex xl:gap-7 xl:text-lg" aria-label="Main">
            {LINKS.map((l) =>
              l.href === "/free-tools" ? (
                <ToolsMenu key={l.href} active={on(l.href)} clear={clear} />
              ) : (
                <Link key={l.href} href={l.href} aria-current={on(l.href) ? "page" : undefined} className={cn("py-3 underline-offset-8 hover:underline", on(l.href) && "text-brand-600 underline decoration-2")}>{l.label}</Link>
              ),
            )}
          </nav>
          <Link href="/login" className={cn("flex h-11 items-center rounded-full px-5 font-semibold transition-colors lg:ml-5 lg:h-12 lg:px-6 lg:text-lg", clear ? "bg-white text-slate-900 hover:bg-brand-100" : "bg-brand-600 text-white hover:bg-brand-700")}>
            <span className="sm:hidden">Login</span><span className="hidden sm:inline">Student login</span>
          </Link>
          <button type="button" className="-mr-2 flex h-11 w-11 cursor-pointer items-center justify-center lg:hidden" aria-expanded={open} aria-controls="site-nav" aria-label={open ? "Close menu" : "Menu"} onClick={() => setOpen(!open)}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <nav id="site-nav" aria-label="Menu" className="absolute inset-x-0 top-full max-h-[calc(100svh-80px)] overflow-y-auto border-b border-slate-300 bg-white px-5 pb-4 lg:hidden" onClick={() => setOpen(false)}>
            {[...LINKS, ...MORE].map((l) => <Link key={l.href} href={l.href} className={cn("block border-t border-slate-200 py-3.5 text-xl", on(l.href) ? "font-semibold text-brand-600" : "text-slate-900")}>{l.label}</Link>)}
          </nav>
        )}
      </header>
    </>
  );
}
