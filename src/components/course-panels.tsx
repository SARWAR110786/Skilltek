"use client";

import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { useState } from "react";
import { CourseArt } from "@/components/course-art";
import type { CourseRow } from "@/components/course-table";
import { cn } from "@/lib/utils";

const LOOK = [
  "bg-[linear-gradient(160deg,#2f8dff,#0a49bd)] text-white",
  "bg-[linear-gradient(160deg,#2b303b,#0a0b0e)] text-white",
  "bg-[linear-gradient(160deg,#d9ebff,#9fd0ff)] text-slate-900",
  "bg-[linear-gradient(160deg,#0f55c4,#08245e)] text-white",
  "bg-[linear-gradient(160deg,#eef6ff,#c4dfff)] text-slate-900",
  "bg-[linear-gradient(160deg,#1a6dee,#0b3a82)] text-white",
];

/** Courses as a row of tall panels. The open one grows and shows its details. */
export function CoursePanels({ courses }: { courses: (CourseRow & { short: string })[] }) {
  const [open, setOpen] = useState(0);
  return (
    <MotionConfig reducedMotion="user">
      <ul className="flex flex-col gap-3 lg:h-[560px] lg:flex-row">
        {courses.map((c, i) => {
          const on = i === open, dark = LOOK[i % LOOK.length].endsWith("white");
          return (
            <li key={c.id} className={cn("course-panel relative min-w-0 overflow-hidden rounded-3xl lg:basis-0", LOOK[i % LOOK.length], dark && "on-dark", on ? "lg:grow-[3.1]" : "lg:grow")} onPointerEnter={(e) => e.pointerType === "mouse" && innerWidth >= 1024 && setOpen(i)}>
              <div aria-hidden="true" className={cn("pointer-events-none absolute transition-all duration-500", on ? "right-6 top-6 h-28 w-36 opacity-100 sm:h-40 sm:w-52 lg:right-8 lg:top-8 lg:h-36 lg:w-46" : "right-5 top-4 h-12 w-16 opacity-60 lg:left-6 lg:right-auto lg:top-7 lg:h-20 lg:w-24")}><CourseArt title={c.title} on={on} /></div>
              <div className="relative flex h-full flex-col p-6 lg:p-5 xl:p-6">
                <h3 className={cn("lg:mt-auto", on && "pt-28 sm:pt-32 lg:pt-0")}>
                  <button type="button" aria-expanded={on} aria-controls={`p-${c.id}`} onClick={() => setOpen(i)} className={cn("w-full cursor-pointer text-left leading-tight after:absolute after:inset-0", on ? (c.title.length > 26 ? "text-[clamp(26px,2.2vw,32px)]" : "text-[clamp(28px,2.7vw,38px)]") : "pr-24 text-[22px] lg:pr-0 lg:text-[17px] xl:text-[18px]")}>{c.title}</button>
                </h3>
                <div id={`p-${c.id}`} hidden={!on}>
                  <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22, duration: 0.45 }} key={String(on)} className="lg:w-[min(27rem,34vw)]">
                    <p className="mt-3 text-lg leading-relaxed">{c.short || "Message us for the topics and the class time."}{c.starts && ` Next class starts ${c.starts}.`}</p>
                    <p className="relative z-10 mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                      <Link href={`/admissions?course=${c.id}`} className={cn("inline-flex h-13 items-center rounded-full px-7 text-lg font-semibold transition-transform duration-300 hover:-translate-y-0.5", dark ? "bg-white text-slate-900" : "bg-slate-900 text-white")}>Apply for this course</Link>
                      {c.site && <a href={c.site.url} target="_blank" rel="noopener" className="py-2 text-lg font-semibold underline decoration-2 underline-offset-4">{c.site.label}</a>}
                    </p>
                  </motion.div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </MotionConfig>
  );
}
