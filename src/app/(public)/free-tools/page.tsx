import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import { FREE_TOOLS } from "@/lib/free-tools";
import { TOOL_ICONS } from "@/components/free-tools/icons";

export const metadata = {
  title: "Our Free Tools · Typing Test, Image Compressor, Images to PDF & More · SkillTek",
  description:
    "Free online tools by SkillTek Institute, Thatta: typing speed test, image compressor, images to PDF, word counter, password generator and marks percentage calculator.",
  alternates: { canonical: "/free-tools" },
};

export default function FreeToolsPage() {
  return (
    <div>
      <PageHero
        eyebrow="Our Free Tools"
        title="Free tools by SkillTek"
        subtitle="Handy tools for students, teachers and businesses — free, no sign-up, and everything runs on your own device."
      />

      <section className="mx-auto max-w-6xl px-4 py-16 lg:py-20">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FREE_TOOLS.map((t, i) => {
            const Icon = TOOL_ICONS[t.icon];
            return (
              <Reveal key={t.slug} delay={i * 70} className="h-full">
                <Link
                  href={`/free-tools/${t.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:-translate-y-0.5 hover:border-brand-400/50 hover:bg-white/[0.06]"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white shadow-lg shadow-brand-600/30">
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {t.tag}
                    </span>
                  </div>
                  <h2 className="mt-5 text-lg font-semibold text-white">{t.name}</h2>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{t.short}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300 group-hover:text-brand-200">
                    Open tool <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </div>

        <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Your files and text never leave your device — the tools work right in your browser.
        </p>
      </section>
    </div>
  );
}
