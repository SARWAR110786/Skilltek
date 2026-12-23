import Link from "next/link";
import { Logo } from "@/components/logo";
import { SocialIcons } from "@/components/social-links";
import { INSTITUTE, MAIN_SITE_URL } from "@/lib/institute";

const LINKS = [["Notices", "/notices"], ["Verify status", "/verify"], ["Get the app", "/download"], ["Privacy", "/privacy"], ["Terms", "/terms"]];

/** Two short lines: who we are and how to reach us, then the links that are not in the menu. */
export function PublicFooter() {
  const link = "py-1.5 text-slate-200 underline-offset-4 hover:text-white hover:underline";
  const row = "flex flex-wrap items-center gap-x-6 gap-y-1";
  return (
    <footer className="on-dark bg-slate-900 text-white">
      <div className="mx-auto max-w-[1280px] px-5 pb-20 pt-7 sm:px-8 sm:pb-6">
        <div className={row}>
          <Logo full className="mb-2 h-auto w-[190px] sm:mb-0" />
          <address className="mr-auto not-italic text-slate-200">{INSTITUTE.address}</address>
          <a href={INSTITUTE.whatsapp} className={link}>{INSTITUTE.phone}</a>
          <a href={`mailto:${INSTITUTE.email}`} className={link}>{INSTITUTE.email}</a>
          <SocialIcons />
        </div>
        <div className={`${row} mt-4 border-t border-white/20 pt-3`}>
          <p className="mr-auto text-slate-200">© {INSTITUTE.name}</p>
          {LINKS.map(([label, href]) => <Link key={href} href={href} className={link}>{label}</Link>)}
          <a href={MAIN_SITE_URL} className={link}>Media Solutions</a>
        </div>
      </div>
    </footer>
  );
}
