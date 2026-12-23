import { Breadcrumbs } from "@/components/structured-data";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { AiToolsDirectory } from "./AiToolsDirectory";

export const metadata = {
  title: "AI Tools List: Free and Paid AI Tools by Work | SkillTek",
  description:
    "More than 160 AI tools for study, writing, slides, pictures, video, voice and coding. See what each one does and if it is free.",
  alternates: { canonical: "/ai-tools" },
  openGraph: { title: "AI Tools List: Free and Paid AI Tools by Work | SkillTek", description: "More than 160 AI tools for study, writing, slides, pictures, video, voice and coding. See what each one does and if it is free.", url: "/ai-tools", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};

export default function AiToolsPage() {
  return (
    <div>
      <Breadcrumbs trail={[["AI tools", "/ai-tools"]]} />
      <PageHero title="AI tools" subtitle="Tools for video, images, voice, writing, coding and automation, picked by our trainers. Each one opens on its own website." />

      <AiToolsDirectory />

      <section className="bg-brand-50 text-slate-900">
        <div className="mx-auto max-w-[1280px] px-5 py-16 sm:px-8 lg:py-24">
          <h2 className="max-w-[14em] text-[clamp(30px,3.2vw,42px)]">Learn to use these tools in class</h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed">See the courses that are open now and ask us which one fits you.</p>
          <Link href="/courses" className="mt-8 inline-flex min-h-14 items-center rounded-full bg-brand-600 px-7 text-lg font-semibold text-white transition-colors hover:bg-brand-700">See the courses</Link>
        </div>
      </section>
    </div>
  );
}
