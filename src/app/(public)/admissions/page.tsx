import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { SocialButtons } from "@/components/social-links";
import { INSTITUTE } from "@/lib/institute";
import { EnquiryForm } from "./EnquiryForm";
import { batchChoices } from "@/lib/batches";

export const metadata = {
  title: "Admission Form for IT Courses in Thatta | SkillTek Institute",
  description:
    "Apply for a computer, IT or AI course at SkillTek Institute, Thatta. Fill in the form in one minute and talk to us on WhatsApp.",
  alternates: { canonical: "/admissions" },
  openGraph: { title: "Admission Form for IT Courses in Thatta | SkillTek Institute", description: "Apply for a computer, IT or AI course at SkillTek Institute, Thatta. Fill in the form in one minute and talk to us on WhatsApp.", url: "/admissions", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};

// Reads live data through connection(); allow this segment to block.
export const instant = false;

async function getCourses() {
  try {
    await connection();
    return await prisma.course.findMany({
      where: { active: true },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    });
  } catch {
    return [];
  }
}

const NEXT = [
  ["WhatsApp opens", "Your details are already written. Press send."],
  ["We reply", "We tell you about the course and the class time."],
  ["You start", "You get a roll number and a student login."],
];

export default async function AdmissionsPage() {
  const courses = await getCourses();
  // Live seats, read after connection() above; the form still works without them.
  const batches = await batchChoices().catch(() => []);

  return (
    <div>
      <section className="sky-band on-dark text-white">
        <div className="mx-auto max-w-[1280px] px-5 pb-44 pt-6 sm:px-8 lg:pb-56 lg:pt-8">
          <nav aria-label="You are here" className="mb-8 lg:mb-12"><Link href="/" className="underline underline-offset-4">Home</Link> <span aria-hidden="true">/</span> Admission</nav>
          <h1 className="text-[clamp(40px,5.4vw,76px)] leading-[1.02]">Admission</h1>
          <p className="mt-4 max-w-2xl text-xl leading-relaxed">Fill in the form and send it on WhatsApp. It takes one minute.</p>
        </div>
      </section>

      <section className="mx-auto -mt-32 max-w-[1280px] px-3 pb-16 sm:px-8 lg:-mt-40 lg:pb-28" aria-labelledby="apply-h">
        <div className="grid overflow-hidden rounded-3xl bg-white shadow-[0_50px_100px_-40px_rgb(6_32_96/0.6)] ring-1 ring-slate-200 lg:grid-cols-[1.6fr_1fr]">
          <div id="apply" className="scroll-mt-28 p-5 sm:p-10 lg:p-12">
            <h2 id="apply-h" className="mb-7 text-[clamp(30px,3.2vw,42px)] text-slate-900">Your details</h2>
            <div id="enquiry"><EnquiryForm courses={courses} batches={batches} /></div>
          </div>
          <aside id="contact" className="night on-dark scroll-mt-28 p-7 text-white sm:p-10 lg:p-12">
            <h2 className="text-3xl">What happens next</h2>
            <ol className="mt-7 grid gap-6">
              {NEXT.map(([name, text], i) => (
                <li key={name} className="flex gap-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white font-display text-xl text-brand-700">{i + 1}</span>
                  <span className="text-lg leading-snug"><b className="block text-xl font-semibold">{name}</b>{text}</span>
                </li>
              ))}
            </ol>
            <h2 className="mt-12 text-3xl">Or talk to us</h2>
            <address className="mt-4 grid gap-1.5 text-xl not-italic leading-relaxed">
              <a href={INSTITUTE.whatsapp} className="self-start font-semibold underline decoration-2 underline-offset-4">{INSTITUTE.phone}</a>
              <a href={`mailto:${INSTITUTE.email}`} className="font-semibold underline decoration-2 underline-offset-4">{INSTITUTE.email}</a>
              <span>{INSTITUTE.address}</span>
            </address>
            <SocialButtons className="mt-7" />
          </aside>
        </div>
      </section>
    </div>
  );
}
