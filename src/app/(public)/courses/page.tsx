import { plainText } from "@/lib/rich-text";
import { Breadcrumbs, JsonLd, SITE } from "@/components/structured-data";
import { connection } from "next/server";
import { courseRows } from "@/lib/course-rows";
import { prisma } from "@/lib/prisma";
import { CourseTable } from "@/components/course-table";
import { PageHero } from "@/components/page-hero";

export const metadata = {
  title: "IT and AI Courses in Thatta | SkillTek Institute",
  description:
    "See the computer, IT and AI courses open now at SkillTek Institute, Thatta. Read what each course covers, how long it takes, and apply online.",
  alternates: { canonical: "/courses" },
  openGraph: { title: "IT and AI Courses in Thatta | SkillTek Institute", description: "See the computer, IT and AI courses open now at SkillTek Institute, Thatta. Read what each course covers, how long it takes, and apply online.", url: "/courses", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};

// Reads live data through connection(); allow this segment to block.
export const instant = false;

async function getCourses() {
  try {
    await connection();
    return await prisma.course.findMany({
      where: { active: true },
      orderBy: { createdAt: "desc" },
    });
  } catch {
    return [];
  }
}

export default async function CoursesPage() {
  const courses = await getCourses();

  return (
    <div>
      <Breadcrumbs trail={[["Courses", "/courses"]]} />
      {courses.length > 0 && <JsonLd data={{ "@context": "https://schema.org", "@graph": courses.map((c) => ({ "@type": "Course", name: c.title, description: plainText(c.description ?? "").replace(/\s+/g, " ").slice(0, 500) || c.title, url: `${SITE}/courses`, provider: { "@id": `${SITE}/#organization` }, hasCourseInstance: { "@type": "CourseInstance", courseMode: "Onsite", courseWorkload: `P${c.durationMonths}M`, location: { "@id": `${SITE}/#organization` } } })) }} />}
      <PageHero title="Courses" subtitle="Choose what you want to learn. Every course gives you a roll number and a student login." />
      <section className="mx-auto max-w-[1280px] px-5 py-14 sm:px-8 lg:py-20">
        <h2 className="sr-only">All courses</h2>
        {courses.length === 0 ? (
          <p className="text-lg text-slate-600">New courses are coming. Message us on WhatsApp to hear first.</p>
        ) : (
          <div id="course-table"><CourseTable courses={courseRows(courses)} /></div>
        )}
      </section>
    </div>
  );
}
