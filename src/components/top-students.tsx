"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useState } from "react";
import { TiltCard } from "@/components/tilt-card";
import type { PublishedStudent } from "@/lib/performance";
import { cn } from "@/lib/utils";

export type WebsiteCourse = { courseTitle: string; period: string; students: PublishedStudent[] };

const marks = (s: PublishedStudent) =>
  ([["Assignments", s.assignment], ["Tests", s.assessment], ["Quizzes", s.quiz], ["Attendance", s.attendance]] as const).filter((m): m is readonly [typeof m[0], number] => m[1] !== null);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function Face({ student, className }: { student: PublishedStudent; className: string }) {
  return student.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={student.avatarUrl} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />
  ) : (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full font-display", className)}>{initials(student.name)}</span>
  );
}

/** The best students of each course, exactly as the office publishes them from the portal. */
export function TopStudents({ courses }: { courses: WebsiteCourse[] }) {
  const [active, setActive] = useState(0);
  const current = courses[Math.min(active, courses.length - 1)];
  if (!current?.students.length) return null;
  const [first, ...rest] = current.students;
  const once = { once: true, amount: 0.4 } as const;
  return (
    <section id="top-students" className="scroll-mt-20 bg-white pb-16 pt-10 lg:pb-28 lg:pt-12" aria-labelledby="top-h">
      <MotionConfig reducedMotion="user">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <h2 id="top-h" className="max-w-[12em] text-[clamp(34px,4.6vw,62px)] leading-[1.04] text-slate-900">Top {current.students.length === 5 ? "five " : ""}students of {current.period}</h2>
            <p className="max-w-sm text-xl leading-relaxed text-slate-700">Ranked on assignments, tests, quizzes and attendance in our student portal.</p>
          </div>
          {courses.length > 1 && (
            <div role="group" aria-label="Course" className="mb-8 flex flex-wrap gap-2.5">
              {courses.map((c, i) => <button key={c.courseTitle} type="button" aria-pressed={i === active} onClick={() => setActive(i)} className={cn("min-h-12 cursor-pointer rounded-full px-5 py-2 text-lg font-semibold transition-colors", i === active ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white" : "bg-brand-50 text-slate-900 hover:bg-brand-100")}>{c.courseTitle}</button>)}
            </div>
          )}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={current.courseTitle} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="grid gap-4 lg:grid-cols-[1.05fr_1fr] lg:gap-5">
              <TiltCard lean={5} className="night on-dark h-full overflow-hidden rounded-3xl text-white">
                <div className="relative flex h-full flex-col p-7 sm:p-10">
                  <span aria-hidden="true" className="pointer-events-none absolute -right-3 -top-14 font-display text-[clamp(220px,30vw,400px)] leading-none text-white/[0.13]">1</span>
                  <Face student={first} className="h-24 w-24 bg-white text-4xl text-brand-700 shadow-[0_0_0_8px_rgb(255_255_255/0.16)]" />
                  <p className="mt-8 text-lg">First position</p>
                  <h3 className="mt-1 text-[clamp(38px,4.8vw,66px)] leading-[1.02]">{first.name}</h3>
                  <p className="mt-3 max-w-[24em] text-lg">{first.courseTitle ?? current.courseTitle}</p>
                  <p className="mt-auto flex items-baseline gap-2.5 pt-10"><b className="font-display text-7xl leading-none tabular-nums">{first.overall}</b><span className="text-xl">out of 100</span></p>
                  <dl className="mt-7 grid gap-x-8 gap-y-4 sm:grid-cols-3">
                    {marks(first).map(([name, value], i) => (
                      <div key={name}>
                        <dt className="flex justify-between text-lg"><span>{name}</span></dt>
                        <dd className="flex items-center gap-3 text-lg font-semibold tabular-nums">
                          <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/20"><motion.span initial={{ scaleX: 0 }} whileInView={{ scaleX: value / 100 }} viewport={once} transition={{ duration: 1, delay: 0.2 + i * 0.12, ease: [0.2, 0.7, 0.2, 1] }} className="block h-full origin-left rounded-full bg-gradient-to-r from-brand-400 to-white" /></span>{value}%
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </TiltCard>
              <ol start={2} className="grid gap-3">
                {rest.map((s, i) => (
                  <motion.li key={`${s.rank}-${s.name}`} initial={{ opacity: 0, x: 36 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ type: "spring", stiffness: 160, damping: 22, delay: i * 0.09 }}>
                    <TiltCard lean={3} className="h-full rounded-2xl bg-brand-50">
                      <div className="relative z-10 flex h-full items-center gap-4 p-4 sm:gap-6 sm:p-6">
                        <span className="w-6 text-center font-display text-3xl tabular-nums text-brand-600">{s.rank}</span>
                        <Face student={s} className="h-14 w-14 bg-gradient-to-b from-brand-500 to-brand-800 text-xl text-white" />
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xl leading-tight text-slate-900 sm:text-2xl">{s.name}</h3>
                          <p className="mt-1 text-base leading-snug text-slate-700 max-sm:hidden">{marks(s).map(([n, v]) => `${n} ${v}%`).join(", ")}</p>
                          <span aria-hidden="true" className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-brand-200"><motion.span initial={{ scaleX: 0 }} whileInView={{ scaleX: s.overall / 100 }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.25 + i * 0.09, ease: [0.2, 0.7, 0.2, 1] }} className="block h-full origin-left rounded-full bg-gradient-to-r from-brand-400 to-brand-700" /></span>
                        </div>
                        <b className="font-display text-3xl tabular-nums text-slate-900 sm:text-4xl">{s.overall}</b>
                      </div>
                    </TiltCard>
                  </motion.li>
                ))}
              </ol>
            </motion.div>
          </AnimatePresence>
        </div>
      </MotionConfig>
    </section>
  );
}
