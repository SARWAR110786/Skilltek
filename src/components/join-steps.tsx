"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useRef } from "react";

const STEPS = [
  ["Send the form", "It opens WhatsApp with your details ready to send."],
  ["Talk to us", "We reply and help you choose the class time."],
  ["Start class", "You get a roll number and a portal login."],
];

/** Three steps on one line. The line fills as the section scrolls. */
export function JoinSteps() {
  const ref = useRef<HTMLOListElement>(null);
  const calm = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.55"] });
  const fill = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  const bar = calm ? undefined : fill;
  return (
    <ol ref={ref} className="relative mt-12 grid gap-9 pl-16 md:grid-cols-3 md:gap-6 md:pl-0 md:pt-20">
      <li aria-hidden="true" className="absolute left-[23px] top-0 h-full w-[3px] rounded-full bg-brand-100 md:hidden"><motion.span style={{ scaleY: bar }} className="block h-full origin-top rounded-full bg-gradient-to-b from-brand-400 to-brand-700" /></li>
      <li aria-hidden="true" className="absolute left-0 top-[23px] hidden h-[3px] w-full rounded-full bg-brand-100 md:block"><motion.span style={{ scaleX: bar }} className="block h-full origin-left rounded-full bg-gradient-to-r from-brand-400 to-brand-700" /></li>
      {STEPS.map(([name, text], i) => (
        <li key={name} className="relative">
          <span className="absolute -left-16 top-0 grid h-12 w-12 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-700 font-display text-xl text-white ring-8 ring-white md:-top-20 md:left-0">{i + 1}</span>
          <h3 className="text-2xl text-slate-900">{name}</h3>
          <p className="mt-2 max-w-[17em] text-lg leading-relaxed text-slate-700">{text}</p>
        </li>
      ))}
    </ol>
  );
}
