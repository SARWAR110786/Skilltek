import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FREE_TOOLS, findTool } from "@/lib/free-tools";
import { CATEGORY_TILE, TOOL_ICONS } from "@/components/free-tools/icons";
import { TypingTest } from "@/components/free-tools/TypingTest";
import { ImageCompressor } from "@/components/free-tools/ImageCompressor";
import { ImageToPdf } from "@/components/free-tools/ImageToPdf";
import { WordCounter } from "@/components/free-tools/WordCounter";
import { PasswordGenerator } from "@/components/free-tools/PasswordGenerator";
import { PercentageCalculator } from "@/components/free-tools/PercentageCalculator";
import { AddPageNumbers, CompressPdf, MergePdf, OrganizePdf, PdfToJpg, RotatePdf, SplitPdf, WatermarkPdf } from "@/components/free-tools/PdfTools";
import { BackgroundRemover } from "@/components/free-tools/BackgroundRemover";
import { ImageConverter } from "@/components/free-tools/ImageConverter";
import { QrCodeGenerator } from "@/components/free-tools/QrCodeGenerator";
import { AgeCalculator } from "@/components/free-tools/AgeCalculator";
import { TextToSpeech } from "@/components/free-tools/TextToSpeech";

const TOOLS: Record<string, () => React.ReactNode> = {
  "merge-pdf": () => <MergePdf />,
  "split-pdf": () => <SplitPdf />,
  "compress-pdf": () => <CompressPdf />,
  "rotate-pdf": () => <RotatePdf />,
  "organize-pdf": () => <OrganizePdf />,
  "image-to-pdf": () => <ImageToPdf />,
  "pdf-to-jpg": () => <PdfToJpg />,
  "add-page-numbers": () => <AddPageNumbers />,
  "watermark-pdf": () => <WatermarkPdf />,
  "background-remover": () => <BackgroundRemover />,
  "image-compressor": () => <ImageCompressor />,
  "image-converter": () => <ImageConverter />,
  "qr-code-generator": () => <QrCodeGenerator />,
  "typing-test": () => <TypingTest />,
  "percentage-calculator": () => <PercentageCalculator />,
  "age-calculator": () => <AgeCalculator />,
  "word-counter": () => <WordCounter />,
  "text-to-speech": () => <TextToSpeech />,
  "password-generator": () => <PasswordGenerator />,
};

export function generateStaticParams() {
  return FREE_TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const tool = findTool((await params).slug);
  if (!tool) return {};
  return {
    title: `${tool.name} · Free Tool · SkillTek`,
    description: tool.description,
    alternates: { canonical: `/free-tools/${tool.slug}` },
  };
}

export default async function FreeToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = findTool(slug);
  const render = TOOLS[slug];
  if (!tool || !render) notFound();
  const Icon = TOOL_ICONS[tool.icon];
  const others = FREE_TOOLS.filter((t) => t.slug !== slug && t.category === tool.category).concat(FREE_TOOLS.filter((t) => t.category !== tool.category)).slice(0, 10);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-[300px] w-[600px] -translate-x-1/2 rounded-full bg-brand-600/20 blur-[120px]" />
        <div className="relative mx-auto max-w-6xl px-4 py-12">
          <Link href="/free-tools" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> All free tools
          </Link>
          <div className="mt-5 flex items-center gap-4">
            <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${CATEGORY_TILE[tool.category]} text-white shadow-lg`}>
              <Icon className="h-7 w-7" />
            </span>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{tool.name}</h1>
              <p className="mt-1 text-slate-400">{tool.description}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 lg:py-14">{render()}</section>

      <section className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-lg font-semibold text-white">More free tools</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {others.map((t) => {
              const I = TOOL_ICONS[t.icon];
              return (
                <Link
                  key={t.slug}
                  href={`/free-tools/${t.slug}`}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm font-medium text-slate-200 transition hover:border-brand-400/50 hover:text-white"
                >
                  <I className="h-5 w-5 shrink-0 text-brand-300" />
                  {t.name}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
