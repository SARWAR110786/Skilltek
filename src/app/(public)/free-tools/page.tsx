import { Breadcrumbs } from "@/components/structured-data";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { TiltCard } from "@/components/tilt-card";
import { Reveal } from "@/components/reveal";
import { CATEGORIES, toolsIn } from "@/lib/free-tools";
import { TOOL_ICONS } from "@/components/free-tools/icons";

export const metadata = {
  title: "Free Online Tools for Students: PDF, Image, Typing Test | SkillTek",
  description:
    "Free tools by SkillTek Institute: merge and compress PDF, remove a photo background, QR code maker, typing speed test, marks percentage and more. No account needed.",
  alternates: { canonical: "/free-tools" },
  openGraph: { title: "Free Online Tools for Students: PDF, Image, Typing Test | SkillTek", description: "Free tools by SkillTek Institute: merge and compress PDF, remove a photo background, QR code maker, typing speed test, marks percentage and more. No account needed.", url: "/free-tools", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};


export default function FreeToolsPage() {
  return (
    <div>
      <Breadcrumbs trail={[["Free tools", "/free-tools"]]} />
      <PageHero
        eyebrow="Our Free Tools"
        title="Free tools"
        subtitle="For PDFs, pictures and study. No sign-up, and your files stay on your device."
      />

      <div className="sticky top-20 z-30 border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-[1280px] no-scrollbar gap-2 overflow-x-auto px-5 py-3 sm:px-8">
          {CATEGORIES.map((c) => (
            <a key={c.id} href={`#${c.id}`} className="shrink-0 flex h-11 items-center rounded-full bg-brand-50 px-5 text-lg font-semibold text-slate-900 transition-colors hover:bg-brand-100">
              {c.name}
            </a>
          ))}
        </nav>
      </div>

      {CATEGORIES.map((c) => (
        <section key={c.id} id={c.id} className="mx-auto max-w-[1280px] scroll-mt-40 px-5 py-12 sm:px-8 lg:py-16">
          <h2 className="text-[clamp(30px,3.2vw,42px)] text-slate-900">{c.name}</h2>
          <p className="mt-2 text-xl text-slate-700">{c.blurb}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {toolsIn(c.id).map((t, i) => {
              const Icon = TOOL_ICONS[t.icon];
              return (
                <Reveal key={t.slug} delay={i * 50} className="h-full">
                  <TiltCard lean={6} className="h-full rounded-3xl bg-white shadow-[0_1px_2px_rgb(11_42_91/0.08),0_24px_50px_-34px_rgb(11_42_91/0.6)] ring-1 ring-slate-200">
                    <Link href={`/free-tools/${t.slug}`} className="group relative z-10 flex h-full flex-col rounded-3xl p-6">
                      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-[0_14px_26px_-12px_rgb(10_73_189/0.9)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105"><Icon className="h-8 w-8" /></span>
                      <h3 className="mt-6 text-[22px] leading-tight text-slate-900">{t.name}</h3>
                      <p className="mt-2 flex-1 text-lg leading-snug text-slate-700">{t.short}</p>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-lg font-semibold text-brand-600">Open<ArrowRight aria-hidden="true" className="h-5 w-5 transition-transform group-hover:translate-x-1" /></span>
                    </Link>
                  </TiltCard>
                </Reveal>
              );
            })}
          </div>
        </section>
      ))}

      <p className="mx-auto flex max-w-[1280px] items-center justify-center gap-2 px-4 pb-16 text-center text-lg text-slate-700">
        <ShieldCheck className="h-4 w-4 shrink-0 text-brand-600" />
        Every tool works inside your browser. Nothing is uploaded.
      </p>
    </div>
  );
}
