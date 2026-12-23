import { Breadcrumbs } from "@/components/structured-data";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PageHero } from "@/components/page-hero";
import { StoryCard } from "@/components/story-card";
import { SocialButtons } from "@/components/social-links";

export const metadata = {
  title: "Student Stories and Reviews | SkillTek Institute, Thatta",
  description:
    "Students of SkillTek Institute, Thatta, talk about their courses, teachers and results.",
  alternates: { canonical: "/testimonials" },
  openGraph: { title: "Student Stories and Reviews | SkillTek Institute, Thatta", description: "Students of SkillTek Institute, Thatta, talk about their courses, teachers and results.", url: "/testimonials", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};

export const instant = false;

async function getStories() {
  try {
    await connection();
    return await prisma.testimonial.findMany({
      where: { published: true },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      select: { id: true, name: true, role: true, quote: true, youtubeId: true, featured: true },
    });
  } catch {
    return [];
  }
}

export default async function TestimonialsPage() {
  const stories = await getStories();

  return (
    <div>
      <Breadcrumbs trail={[["Student stories", "/testimonials"]]} />
      <PageHero title="Student stories" subtitle="SkillTek students talk about what they learned." />
      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 py-14 lg:py-20">
        {stories.length === 0 ? (
          <div className="border-t border-slate-300 pt-8">
            <h2 className="text-3xl text-slate-900">The first stories are coming</h2>
            <p className="mt-3 text-lg text-slate-600">Until then, see student work on our social pages.</p>
            <SocialButtons className="mt-6" />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stories.map((s) => <StoryCard key={s.id} story={s} />)}
          </div>
        )}
        <Link href="/admissions" className="inline-flex min-h-14 items-center gap-3 rounded-lg bg-brand-600 px-7 font-semibold text-white transition-colors hover:bg-brand-700 mt-12">Apply for admission <ArrowRight className="h-5 w-5" /></Link>
      </section>
    </div>
  );
}
