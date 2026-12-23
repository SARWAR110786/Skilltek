import Link from "next/link";
import { Breadcrumbs, JsonLd, SITE } from "@/components/structured-data";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FREE_TOOLS, findTool } from "@/lib/free-tools";
import { TOOL_ICONS } from "@/components/free-tools/icons";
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
    title: `${tool.name} Online, Free | SkillTek`,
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
      <Breadcrumbs trail={[["Free tools", "/free-tools"], [tool.name, `/free-tools/${tool.slug}`]]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: tool.name, description: tool.description, url: `${SITE}/free-tools/${tool.slug}`, applicationCategory: "UtilitiesApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "PKR" }, publisher: { "@id": `${SITE}/#organization` } }} />
      <section className="sky-band on-dark text-white">
        <div className="mx-auto max-w-[1280px] px-5 pb-28 pt-6 sm:px-8 lg:pb-36 lg:pt-8">
          <nav aria-label="You are here" className="mb-8"><Link href="/free-tools" className="inline-flex items-center gap-2 py-1 underline underline-offset-4"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> All free tools</Link></nav>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-5">
            <span aria-hidden="true" className="grid h-20 w-20 place-items-center rounded-3xl bg-white text-brand-600 shadow-[0_24px_50px_-18px_rgb(4_20_70/0.8)]"><Icon className="h-10 w-10" /></span>
            <h1 className="text-[clamp(40px,5.4vw,76px)] leading-[1.02]">{tool.name}</h1>
          </div>
          <p className="mt-6 max-w-2xl text-xl leading-relaxed">{tool.description}</p>
        </div>
      </section>

      <section id="tool" data-slug={slug} className="tool-body relative mx-auto -mt-20 max-w-[1280px] px-3 pb-16 sm:px-8 lg:pb-24"><div>{render()}</div></section>

      <section className="bg-brand-50">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 py-14">
          <h2 className="text-[clamp(30px,3.2vw,42px)] text-slate-900">More free tools</h2>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {others.map((t) => {
              const I = TOOL_ICONS[t.icon];
              return (
                <Link
                  key={t.slug}
                  href={`/free-tools/${t.slug}`}
                  className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 text-lg font-semibold text-slate-900 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-18px_rgb(10_73_189/0.7)]"
                >
                  <I className="h-6 w-6 shrink-0 text-brand-600" />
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
