"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { RichText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

export type CourseRow = { id: string; title: string; months: number; text: string; starts: string | null; site: { url: string; label: string } | null };

const span = (m: number) => `${m} month${m === 1 ? "" : "s"}`;

/** The courses the office has made in the portal, with the length set there. Each row opens for the details. */
export function CourseTable({ courses }: { courses: CourseRow[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const dated = courses.some((c) => c.starts);
  const grid = cn("lg:grid lg:items-center lg:gap-8", dated ? "lg:grid-cols-[1.5fr_1fr_0.7fr_24px]" : "lg:grid-cols-[1.5fr_1fr_24px]");
  return (
    <div>
      <div className={cn("hidden border-b border-slate-900 pb-2 font-semibold text-slate-600", grid)} aria-hidden="true">
        <span>Course</span>
        <span>Length</span>
        {dated && <span>Next start</span>}
      </div>
      <ul>
        {courses.map((c) => {
          const on = open === c.id;
          return (
            <li key={c.id} className="border-b border-slate-300">
              <h3>
                <button type="button" aria-expanded={on} aria-controls={`c-${c.id}`} onClick={() => setOpen(on ? null : c.id)} className={cn("group relative w-full cursor-pointer py-5 pr-10 text-left lg:py-6 lg:pr-0", grid)}>
                  <span className="block text-2xl font-semibold text-slate-900 group-hover:text-brand-600">{c.title}</span>
                  <span className="mt-2 block font-sans text-lg font-normal text-slate-700 lg:mt-0">{span(c.months)}</span>
                  {dated && <span className="mt-1 block font-sans text-lg font-normal text-slate-700 lg:mt-0">{c.starts ?? "Ask us"}</span>}
                  <ChevronDown aria-hidden="true" className={cn("absolute right-1 top-6 h-6 w-6 text-slate-600 transition-transform lg:static", on && "rotate-180")} />
                </button>
              </h3>
              <div id={`c-${c.id}`} hidden={!on} className="max-w-2xl pb-8 text-lg leading-relaxed text-slate-700">
                {c.text ? <RichText text={c.text} /> : <p>Call or message us for the topics and the class time.</p>}
                <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <Link href={`/admissions?course=${c.id}`} className="inline-flex h-12 items-center rounded-lg bg-brand-600 px-6 font-semibold text-white transition-colors hover:bg-brand-700">Apply for this course</Link>
                  {c.site && <a href={c.site.url} target="_blank" rel="noopener" className="py-2 font-semibold text-brand-600 underline decoration-brand-200 decoration-2 underline-offset-4 hover:decoration-brand-600">{c.site.label}</a>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
