"use client";

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";

const MISSION = "Our mission is to teach students real skills, and to serve businesses, from one platform.";
const VISION = "Our vision is a town where every student who comes to us can earn from a skill.";

function Word({ text, at, progress }: { text: string; at: [number, number]; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, at, [0.24, 1]);
  return <><motion.span style={{ opacity }}>{text}</motion.span>{" "}</>;
}

/** Mission and vision in large words that light up one after another as the page scrolls. */
export function Mission() {
  const ref = useRef<HTMLDivElement>(null);
  const calm = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.55"] });
  const all = [MISSION.split(" "), VISION.split(" ")], total = all[0].length + all[1].length;
  return (
    <section className="px-3 sm:px-5" aria-label="Our mission and vision">
      <div className="sky-band on-dark rounded-3xl text-white">
        <div ref={ref} className="mx-auto grid max-w-[1240px] gap-12 px-6 py-20 sm:px-10 lg:gap-16 lg:py-32">
          {all.map((words, part) => (
            <p key={part} className={`font-display tracking-[-0.03em] ${part ? "max-w-[22em] text-[clamp(24px,2.9vw,40px)] leading-[1.2] lg:justify-self-end" : "max-w-[17em] text-[clamp(32px,5vw,70px)] leading-[1.08]"}`}>
              {calm ? words.join(" ") : <><span className="sr-only">{words.join(" ")}</span><span aria-hidden="true">{words.map((w, i) => { const n = part ? all[0].length + i : i; return <Word key={i} text={w} progress={scrollYProgress} at={[n / total, Math.min(1, (n + 2) / total)]} />; })}</span></>}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
