import Link from "next/link";
import { connection } from "next/server";
import { AiFinder } from "@/components/ai-finder";
import { CoursePanels } from "@/components/course-panels";
import { FreeToolsShow } from "@/components/free-tools-show";
import { Hero } from "@/components/hero";
import { JoinSteps } from "@/components/join-steps";
import { Mission } from "@/components/mission";
import { VerifyAndApp } from "@/components/verify-and-app";
import { PortalShowcase } from "@/components/portal-showcase";
import { courseRows } from "@/lib/course-rows";
import { SocialButtons } from "@/components/social-links";
import { INSTITUTE } from "@/lib/institute";
import { plainText } from "@/lib/rich-text";
import { prisma } from "@/lib/prisma";
import { TopStudents } from "@/components/top-students";
import { MONTHS } from "@/lib/challan";
import { parsePublished } from "@/lib/performance";
import { StoryCard } from "@/components/story-card";

export const metadata = { alternates: { canonical: "/" } };

export const instant = false;

async function getData() {
  try {
    await connection();
    const [courses, topStudents, stories] = await Promise.all([
      prisma.course.findMany({
        where: { active: true },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.topStudentsPublication
        .findUnique({ where: { id: "current" } })
        .catch(() => null),
      prisma.testimonial
        .findMany({
          where: { published: true },
          orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
          take: 4,
          select: { id: true, name: true, role: true, quote: true, youtubeId: true, featured: true },
        })
        .catch(() => []),
    ]);
    return { courses, topStudents, stories };
  } catch {
    return { courses: [], topStudents: null, stories: [] };
  }
}

const wrap = "mx-auto max-w-[1280px] px-5 sm:px-8";
const big = "text-[clamp(34px,4.6vw,62px)] leading-[1.04] text-slate-900";
const link = "font-semibold text-brand-600 underline decoration-brand-200 decoration-2 underline-offset-4 hover:decoration-brand-600";

/** The first sentence or two of a course description. The full text is on the courses page. */
const short = (text: string | null) => {
  // Many descriptions begin with the course name on its own line. The panel already shows the name.
  const t = plainText((text ?? "").replace(/^\s*[^\n.]{3,90}\n+(?=\S)/, "")).replace(/\s+/g, " ").trim();
  return t.length <= 140 ? t : `${t.slice(0, t.lastIndexOf(" ", 138))}...`;
};

export default async function HomePage() {
  const { courses, topStudents, stories } = await getData();

  return (
    <>
      <Hero />
      {topStudents && (
        <div id="top-five"><TopStudents
          // Strip internal ids before they reach the public page.
          courses={parsePublished(topStudents.students, {
            month: topStudents.month,
            year: topStudents.year,
          }).map((c) => ({
            courseTitle: c.courseTitle,
            period: `${MONTHS[c.month - 1] ?? ""} ${c.year}`,
            students: c.students.map(({ studentId: _id, ...rest }) => rest),
          }))}
        /></div>
      )}
      <Mission />
      <AiFinder />

      <section id="courses" className="scroll-mt-20 bg-white pb-20 lg:pb-32" aria-labelledby="courses-h">
        <div className={wrap}>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <h2 id="courses-h" className={`${big} max-w-[12em]`}>Courses open now</h2>
            <p className="max-w-sm text-xl leading-relaxed text-slate-700">{INSTITUTE.about} <Link href="/courses" className={link}>See all courses</Link></p>
          </div>
          {courses.length === 0 ? <p className="text-lg text-slate-700">New courses are coming. Message us on WhatsApp to hear first.</p> : <div id="course-panels"><CoursePanels courses={courseRows(courses).map((c) => ({ ...c, short: short(c.text) }))} /></div>}
        </div>
      </section>

      <PortalShowcase />
      <VerifyAndApp />

      <FreeToolsShow />

      {stories.length > 0 && (
        <section className="border-t border-slate-200 bg-white py-16 lg:py-24" aria-labelledby="stories-h">
          <div className={wrap}>
            <div className="mb-10 flex flex-wrap items-end justify-between gap-5 lg:mb-16">
              <h2 id="stories-h" className={big}>From our students</h2>
              <Link href="/testimonials" className={link}>All stories</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stories.map((s) => <StoryCard key={s.id} story={s} />)}
            </div>
          </div>
        </section>
      )}

      <section className="bg-white pb-20 lg:pb-32" aria-labelledby="join-h">
        <div className={wrap}>
          <h2 id="join-h" className={big}>How to join</h2>
          <div id="join-steps"><JoinSteps /></div>
        </div>
      </section>

      <section className="bg-white px-3 pb-3 sm:px-5 sm:pb-5" aria-labelledby="visit-h">
        <div className="sky-band on-dark overflow-hidden rounded-3xl text-white">
          <div className="mx-auto grid max-w-[1240px] items-end gap-10 px-6 py-14 sm:px-10 lg:grid-cols-[1.3fr_1fr] lg:py-20">
            <div>
              <h2 id="visit-h" className="text-[clamp(36px,5.4vw,76px)] leading-[1.02]">Come and see a class</h2>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/admissions" className="inline-flex h-14 items-center rounded-full bg-white px-8 text-lg font-semibold text-slate-900 transition-transform duration-300 hover:-translate-y-0.5">Apply for admission</Link>
                <a href={INSTITUTE.whatsapp} className="inline-flex h-14 items-center rounded-full bg-slate-900 px-8 text-lg font-semibold text-white transition-transform duration-300 hover:-translate-y-0.5">Ask on WhatsApp</a>
              </div>
            </div>
            <address className="text-xl not-italic leading-relaxed">
              {INSTITUTE.address}
              <br />
              <a href={INSTITUTE.whatsapp} className="font-semibold underline decoration-2 underline-offset-4">{INSTITUTE.phone}</a>
              <br />
              <a href={`mailto:${INSTITUTE.email}`} className="font-semibold underline decoration-2 underline-offset-4">{INSTITUTE.email}</a>
              <SocialButtons className="mt-7" />
            </address>
          </div>
        </div>
      </section>
    </>
  );
}
