import { Breadcrumbs } from "@/components/structured-data";
import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { TEAM } from "@/lib/team";

export const metadata = {
  title: "About SkillTek Institute, Thatta: Our Team and Teaching",
  description:
    "Meet the team of SkillTek Institute in Thatta, Sindh. We teach computer, IT and AI skills by practice.",
  alternates: { canonical: "/about" },
  openGraph: { title: "About SkillTek Institute, Thatta: Our Team and Teaching", description: "Meet the team of SkillTek Institute in Thatta, Sindh. We teach computer, IT and AI skills by practice.", url: "/about", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};

export default function AboutPage() {
  return (
    <div>
      <Breadcrumbs trail={[["About", "/about"]]} />
      <PageHero title="About the institute" subtitle="We teach IT and AI skills by practice, at a fair price." />
      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 py-14 lg:grid lg:grid-cols-[1fr_2.4fr] lg:gap-16 lg:py-20">
        <h2 className="text-[clamp(30px,3.2vw,42px)] text-slate-900 mb-5">How we teach</h2>
        <div className="max-w-2xl space-y-5 text-xl leading-relaxed text-slate-700">
          <p>Students practise with teachers in class. The same team also does the media and software work of SkillTek.</p>
          <p>Attendance, assignments, fees and results are kept online, so students and teachers always see the same record.</p>
        </div>
      </section>
      <section className="border-t border-slate-200 py-14 lg:py-20" aria-labelledby="team-h">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <h2 id="team-h" className="text-[clamp(30px,3.2vw,42px)] text-slate-900">Our team</h2>
          <ul className="mt-8 grid gap-x-10 lg:grid-cols-2">
            {TEAM.map((m) => (
              <li key={m.name} className="grid gap-x-7 gap-y-4 border-t border-slate-300 py-9 sm:grid-cols-[180px_1fr]">
                <div className="relative aspect-square w-full max-w-[180px] overflow-hidden bg-slate-100 sm:aspect-[4/5]">
                  <Image src={m.image} alt={m.name} fill sizes="180px" className="object-cover object-[50%_20%]" />
                </div>
                <div>
                  <h3 className="text-[26px] font-semibold leading-tight text-slate-900">{m.name}</h3>
                  <p className="mt-1 text-lg text-slate-700">{m.role}</p>
                  <ul className="mt-4 list-disc space-y-1 pl-5 text-lg text-slate-700 marker:text-brand-600">
                    {m.responsibilities.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                  {(m.portfolio || m.linkedin) && (
                    <p className="mt-4 flex gap-6 text-lg">
                      {m.portfolio && <a href={m.portfolio} target="_blank" rel="noopener" className="font-semibold text-brand-600 underline decoration-brand-200 decoration-2 underline-offset-4 hover:decoration-brand-600">Portfolio</a>}
                      {m.linkedin && <a href={m.linkedin} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-600 underline decoration-brand-200 decoration-2 underline-offset-4 hover:decoration-brand-600">LinkedIn</a>}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <Link href="/admissions" className="inline-flex h-13 items-center rounded-lg bg-brand-600 px-7 text-lg font-semibold text-white transition-colors hover:bg-brand-700 mt-4">Apply for admission</Link>
        </div>
      </section>
    </div>
  );
}
