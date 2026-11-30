import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import { CATEGORIES, toolsIn } from "@/lib/free-tools";
import { CATEGORY_TILE, TOOL_ICONS } from "@/components/free-tools/icons";

export const metadata = {
  title: "Free Online Tools · PDF, Image & Student Tools · SkillTek",
  description:
    "Free tools by SkillTek Institute, Thatta: merge, split and compress PDF, JPG to PDF, AI background remover, image compressor, QR code generator, typing test and more. No sign-up, files stay on your device.",
  alternates: { canonical: "/free-tools" },
};

const BADGE: Record<string, string> = {
  Popular: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  New: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  AI: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30",
};

export default function FreeToolsPage() {
  return (
    <div>
      <PageHero
        eyebrow="Our Free Tools"
        title="Every tool you need, free"
        subtitle="PDF, image and student tools by SkillTek — no sign-up, no watermark, and your files never leave your device."
      />

      <div className="sticky top-20 z-30 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3">
          {CATEGORIES.map((c) => (
            <a key={c.id} href={`#${c.id}`} className="shrink-0 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm font-medium text-slate-300 transition hover:border-brand-400 hover:text-white">
              {c.name}
            </a>
          ))}
        </nav>
      </div>

      {CATEGORIES.map((c) => (
        <section key={c.id} id={c.id} className="mx-auto max-w-6xl scroll-mt-36 px-4 py-12">
          <h2 className="text-2xl font-bold text-white">{c.name}</h2>
          <p className="mt-1 text-slate-400">{c.blurb}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {toolsIn(c.id).map((t, i) => {
              const Icon = TOOL_ICONS[t.icon];
              return (
                <Reveal key={t.slug} delay={i * 50} className="h-full">
                  <Link
                    href={`/free-tools/${t.slug}`}
                    className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition duration-200 hover:-translate-y-1 hover:border-brand-400/50 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-brand-900/30"
                  >
                    <div className="flex items-start justify-between">
                      <span className={`grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${CATEGORY_TILE[t.category]} text-white shadow-lg transition group-hover:scale-110`}>
                        <Icon className="h-6 w-6" />
                      </span>
                      {t.badge && <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${BADGE[t.badge]}`}>{t.badge}</span>}
                    </div>
                    <h3 className="mt-4 font-semibold text-white">{t.name}</h3>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-400">{t.short}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300 group-hover:text-brand-200">
                      Open tool <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </section>
      ))}

      <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-4 pb-16 text-center text-sm text-slate-500">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        Private by design: every tool works inside your browser, so your PDFs and photos are never uploaded.
      </p>
    </div>
  );
}
