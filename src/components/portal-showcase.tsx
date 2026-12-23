"use client";

import Image from "next/image";
import { AnimatePresence, MotionConfig, motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Screen = [name: string, file: string, text: string];
const ROLES: [string, Screen[]][] = [
  ["Student", [
    ["Overview", "student-home", "Your course, your attendance and what to do next."],
    ["Assignments", "student-assignments", "Read the task and upload your work."],
    ["Quizzes", "student-quizzes", "Timed quizzes, with the result at the end."],
    ["Attendance", "student-attendance", "Every class, present or absent."],
    ["Fees", "student-fees", "What is paid, what is due, and the slip to download."],
    ["Results", "student-results", "Marks from every test in one place."],
  ]],
  ["Teacher", [
    ["Overview", "teacher-home", "All classes and students on one page."],
    ["Attendance", "teacher-attendance", "Mark the whole class in one minute."],
    ["Assignments", "teacher-assignments", "Give work, then open what students send."],
    ["Quizzes", "teacher-quizzes", "Build a quiz and give it to a course."],
    ["Students", "teacher-students", "Find any student quickly."],
  ]],
  ["Office", [
    ["Dashboard", "admin-home", "Fees, expenses and profit for the month."],
    ["Students", "admin-students", "Add a student and the login is ready."],
    ["Fee slips", "admin-fees", "Make fee slips and see who has not paid."],
    ["Reports", "admin-reports", "The monthly money report, ready to print."],
  ]],
];

/** Real pictures of the portal. The screen stands up as it scrolls into view and changes with the buttons. */
export function PortalShowcase() {
  const [role, setRole] = useState(0);
  const [at, setAt] = useState(0);
  const calm = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 0.25"] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 26 });
  const lean = useTransform(p, [0, 1], [32, 0]), size = useTransform(p, [0, 1], [0.86, 1]), phoneY = useTransform(p, [0, 1], [150, 0]);
  const screens = ROLES[role][1], [name, file, text] = screens[at];
  const swap = { initial: { opacity: 0, scale: 1.02 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0 }, transition: { duration: 0.35 } };
  return (
    <section id="portal" className="night on-dark overflow-clip py-20 text-white lg:py-32" aria-labelledby="portal-h">
      <MotionConfig reducedMotion="user">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="portal-h" className="text-[clamp(34px,4.6vw,62px)] leading-[1.04]">Our own portal, built by us</h2>
            <p className="mx-auto mt-5 max-w-xl text-xl leading-relaxed text-white">Every student gets a login. Teachers and the office use the same system.</p>
            <div role="group" aria-label="Whose screens?" className="mt-8 inline-flex rounded-full bg-white/12 p-1.5">
              {ROLES.map(([r], i) => (
                <button key={r} type="button" aria-pressed={i === role} onClick={() => { setRole(i); setAt(0); }} className={cn("relative h-12 cursor-pointer rounded-full px-6 text-lg font-semibold transition-colors sm:px-8", i === role ? "text-slate-900" : "text-white")}>
                  {i === role && <motion.span layoutId="role" transition={{ type: "spring", stiffness: 380, damping: 32 }} className="absolute inset-0 rounded-full bg-white" />}
                  <span className="relative">{r}</span>
                </button>
              ))}
            </div>
          </div>

          <div ref={stage} className="relative mt-10 lg:mt-14" style={{ perspective: 1400 }}>
            <motion.div style={calm ? undefined : { rotateX: lean, scale: size, transformOrigin: "50% 100%" }} className="relative mx-auto max-w-[1120px] rounded-2xl bg-[linear-gradient(180deg,#5cb6ff,#0a49bd)] p-[1.5px] shadow-[0_60px_120px_-30px_rgb(10_95_224/0.75)] lg:rounded-3xl">
              <div className="rounded-[inherit] bg-slate-900 p-2 lg:p-3">
                <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-white lg:rounded-2xl">
                  <AnimatePresence initial={false}>
                    <motion.div key={file} {...swap} className="absolute inset-0"><Image src={`/portal/${file}.webp`} alt={`${ROLES[role][0]} portal, ${name} page`} fill sizes="(min-width:1200px) 1120px, 95vw" className="object-cover object-top" /></motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
            <AnimatePresence>
              {role === 0 && (
                <motion.div key="phone" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={calm ? undefined : { y: phoneY }} className="absolute -bottom-10 right-0 w-[24%] rounded-[clamp(14px,2.6vw,36px)] bg-slate-900 p-[clamp(3px,0.6vw,8px)] shadow-[0_40px_80px_-20px_rgb(0_0_0/0.8)] ring-1 ring-white/30 lg:w-[19%]">
                  <div className="relative aspect-[390/844] overflow-hidden rounded-[clamp(11px,2.2vw,29px)] bg-white">
                    <AnimatePresence initial={false}>
                      <motion.div key={file} {...swap} className="absolute inset-0"><Image src={`/portal/${file}-phone.webp`} alt={`The same page on a phone`} fill sizes="240px" className="object-cover object-top" /></motion.div>
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-16 text-center">
            <div role="group" aria-label="Which page?" className="flex flex-wrap justify-center gap-2">
              {screens.map(([s], i) => <button key={s} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={cn("h-12 cursor-pointer rounded-full border px-5 text-lg font-semibold transition-colors", i === at ? "border-brand-300 bg-brand-600 text-white" : "border-white/35 text-white hover:border-white hover:bg-white/10")}>{s}</button>)}
            </div>
            <p aria-live="polite" className="mt-5 text-xl text-white">{text}</p>
            <p className="mt-2 text-slate-300">Real screens of our portal. The names and numbers are samples.</p>
          </div>
        </div>
      </MotionConfig>
    </section>
  );
}
