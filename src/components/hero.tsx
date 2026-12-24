"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { Logo } from "@/components/logo";
import { LogoRain } from "@/components/logo-rain";
import { TiltCard } from "@/components/tilt-card";
import { ACADEMY_DOST_URL, MAIN_SITE_URL } from "@/lib/institute";
import { GORES, RIBS } from "@/lib/umbrella-shape";

const TITLE = ["Learn", "IT", "and", "AI", "skills", "under", "one", "umbrella"];

/** Hangs from the umbrella on a thread and swings when the cursor moves past. */
function Hanging({ children, delay, thread }: { children: ReactNode; delay: number; thread: string }) {
  const calm = useReducedMotion();
  const swing = useSpring(0, { stiffness: 38, damping: 3.2, mass: 1 });
  useEffect(() => { if (!calm) { const t = setTimeout(() => { swing.jump(5); swing.set(0); }, delay); return () => clearTimeout(t); } }, [calm, delay, swing]);
  return (
    <motion.li
      style={{ rotate: swing, transformOrigin: "50% 0" }}
      onPointerEnter={(e) => { if (!calm && e.pointerType === "mouse") { swing.jump(e.movementX > 0 ? -2.4 : 2.4); swing.set(0); } }}
      className="flex flex-col"
    >
      <span aria-hidden="true" className={`mx-auto hidden w-px shrink-0 bg-slate-900/50 md:block ${thread}`} />
      {children}
    </motion.li>
  );
}

function Door({ href, image, name, text, action, away }: { href: string; image: string; name: string; text: string; action: string; away?: boolean }) {
  const body = (
    <>
      <span className="block overflow-hidden rounded-xl bg-brand-50">
        <Image src={image} alt="" width={960} height={600} priority className="aspect-[16/10] w-full object-cover object-left-top transition-transform duration-700 ease-out group-hover:scale-[1.06]" />
      </span>
      <span className="flex flex-1 flex-col px-3 pb-3 pt-5">
        <span className="font-display text-[22px] leading-tight text-slate-900">{name}</span>
        <span className="mt-1.5 text-lg leading-snug text-slate-700">{text}</span>
        <span className="mt-auto flex items-center gap-1.5 pt-4 text-lg font-semibold text-brand-600">{action}<ArrowUpRight aria-hidden="true" className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
      </span>
    </>
  );
  const look = "group relative z-10 flex h-full flex-col p-2.5";
  return (
    <TiltCard className="h-full rounded-2xl bg-white shadow-[0_24px_60px_-24px_rgb(8_42_120/0.55)]">
      {away ? <a href={href} className={look}>{body}</a> : <Link href={href} className={look}>{body}</Link>}
    </TiltCard>
  );
}

/** The opening: a blue sky, AI tools raining down, and SkillTek as the umbrella with everything it runs underneath. */
export function Hero() {
  const canopy = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const calm = useReducedMotion();
  const [stopped, setStopped] = useState(false);
  const aim = useMotionValue(0);
  const tilt = useSpring(aim, { stiffness: 50, damping: 9 });
  return (
    <section
      id="hero"
      aria-labelledby="hero-h"
      className="sky relative -mt-20 overflow-clip pt-20"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || calm) return;
        const b = e.currentTarget.getBoundingClientRect();
        light.current?.style.setProperty("--mx", `${e.clientX - b.left}px`);
        light.current?.style.setProperty("--my", `${e.clientY - b.top}px`);
        aim.set(((e.clientX - b.left) / b.width - 0.5) * 5);
      }}
      onPointerLeave={() => aim.set(0)}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="drift absolute -left-[12vw] top-[18%] h-[46vw] w-[46vw] rounded-full bg-[radial-gradient(closest-side,rgb(120_205_255/0.5),transparent)]" />
        <div className="drift-back absolute -right-[10vw] top-[6%] h-[50vw] w-[50vw] rounded-full bg-[radial-gradient(closest-side,rgb(8_40_140/0.65),transparent)]" />
        <div ref={light} className="cursor-light absolute inset-0" />
      </div>
      <LogoRain canopy={canopy} tilt={tilt} stopped={stopped} />

      <div className="relative mx-auto max-w-[1280px] px-5 pb-16 pt-12 text-center sm:px-8 lg:pb-24 lg:pt-16">
        <h1 id="hero-h" className="mx-auto max-w-[13em] text-[clamp(40px,6.1vw,84px)] leading-[1.02] text-white">
          {TITLE.map((w, i) => <span key={i}><span className="word" style={{ "--i": i } as CSSProperties}>{w}</span>{" "}</span>)}
        </h1>
        <p className="mx-auto mt-6 max-w-[34em] text-balance text-xl leading-relaxed text-white">
          SkillTek is an institute for IT and AI courses, and a media and software team for businesses.
        </p>
        <div className="on-dark mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/admissions" className="inline-flex h-14 items-center rounded-full bg-white px-8 text-lg font-semibold text-slate-900 shadow-[0_10px_30px_-10px_rgb(5_24_84/0.6)] transition-transform duration-300 hover:-translate-y-0.5 active:scale-[0.98]">Apply for admission</Link>
          <Link href="#ai-tools" className="inline-flex h-14 items-center rounded-full bg-slate-900 px-8 text-lg font-semibold text-white transition-transform duration-300 hover:-translate-y-0.5 active:scale-[0.98]">Find an AI tool</Link>
          <a href={MAIN_SITE_URL} className="inline-flex h-14 items-center gap-2 rounded-full border-2 border-white px-7 text-lg font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-white hover:text-slate-900 active:scale-[0.98]">Media Solutions<ArrowUpRight aria-hidden="true" className="h-5 w-5" /></a>
        </div>

        <div className="mx-auto mt-16 max-w-[1280px] lg:mt-20">
          <div ref={canopy} className="relative">
            <motion.div style={{ rotate: tilt, transformOrigin: "50% 45%" }}>
              <div className="open-up relative">
                <svg viewBox="0 0 1200 270" className="block h-auto w-full overflow-visible drop-shadow-[0_26px_30px_rgb(5_24_84/0.35)]" aria-hidden="true">
                  <defs>
                    <linearGradient id="u-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f8dff" /><stop offset="1" stopColor="#083a94" /></linearGradient>
                    <linearGradient id="u-white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#c4dfff" /></linearGradient>
                    <linearGradient id="u-black" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b303b" /><stop offset="1" stopColor="#0a0b0e" /></linearGradient>
                  </defs>
                  <ellipse cx="600" cy="250" rx="588" ry="22" fill="#062a6e" />
                  <path d="M600 -8V24" stroke="#111318" strokeWidth="9" strokeLinecap="round" />
                  {GORES.map((d, i) => <path key={i} d={d} fill={`url(#${["u-blue", "u-white", "u-black", "u-white", "u-blue"][i]})`} />)}
                  {RIBS.map((d) => <path key={d} d={d} fill="none" stroke="#0a0b0e" strokeOpacity=".22" strokeWidth="2" />)}
                </svg>
                <Logo className="absolute left-1/2 top-[43%] h-auto w-[17%] -translate-x-1/2 text-white" />
              </div>
            </motion.div>
          </div>
          <ul className="relative mx-auto mt-5 grid max-w-[1120px] gap-5 text-left md:-mt-[1.8%] md:grid-cols-3 md:items-start md:gap-6">
            <Hanging delay={900} thread="h-14"><Door href={ACADEMY_DOST_URL} away image="/portal/academy-dost.webp" name="Academy Dost" text="One app to run a whole institute" action="Open the website" /></Hanging>
            <Hanging delay={1050} thread="h-24"><Door href={MAIN_SITE_URL} away image="/portal/media-site.webp" name="SkillTek Media Solutions" text="Websites, software, automation and marketing" action="Open the website" /></Hanging>
            <Hanging delay={1200} thread="h-14">
              <TiltCard className="h-full rounded-2xl bg-white/75 shadow-[0_24px_60px_-24px_rgb(8_42_120/0.45)]">
                <div className="flex h-full flex-col p-2.5">
                  <div className="sky-band grid aspect-[16/10] place-items-center overflow-hidden rounded-xl" aria-hidden="true">
                    <svg viewBox="0 0 120 120" className="h-28 w-28">
                      {[0, 1, 2].map((i) => <motion.rect key={i} x={36 - i * 10} y={36 - i * 10} width={48 + i * 20} height={48 + i * 20} rx={10 + i * 3} fill="none" stroke="#fff" strokeOpacity={1 - i * 0.32} strokeWidth="3" animate={calm || stopped ? { rotate: 45 } : { rotate: [45, 135] }} transition={{ duration: 5, delay: i * 0.35, repeat: calm || stopped ? 0 : Infinity, repeatDelay: 1.5, ease: [0.6, 0, 0.2, 1] }} />)}
                    </svg>
                  </div>
                  <div className="flex flex-1 flex-col px-3 pb-3 pt-5">
                    <p className="font-display text-[22px] leading-tight text-slate-900">Our next product</p>
                    <p className="mt-1.5 text-lg leading-snug text-slate-700">We are building it now</p>
                    <p className="mt-auto pt-4 text-lg font-semibold text-slate-600">Coming soon</p>
                  </div>
                </div>
              </TiltCard>
            </Hanging>
          </ul>
        </div>
        {!calm && (
          <button type="button" onClick={() => setStopped(!stopped)} className="mt-8 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-slate-700 hover:bg-brand-100">
            {stopped ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}{stopped ? "Play the animation" : "Stop the animation"}
          </button>
        )}
      </div>
    </section>
  );
}
