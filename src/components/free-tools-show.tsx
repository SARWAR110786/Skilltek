"use client";

import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { TOOL_ICONS } from "@/components/free-tools/icons";
import { SampleQuiz } from "@/components/sample-quiz";
import { TiltCard } from "@/components/tilt-card";
import { CATEGORIES, FREE_TOOLS, toolsIn } from "@/lib/free-tools";
import { QR_PATH, QR_SIZE } from "@/lib/site-qr";
import { cn } from "@/lib/utils";

const LINE = "A little practice every day makes you fast.";
const loop = { duration: 4.5, repeat: Infinity, ease: "easeInOut" } as const;

function Tile({ slug, title, text, className, children, dark = true }: { slug: string; title: string; text: string; className: string; children: ReactNode; dark?: boolean }) {
  return (
    <TiltCard lean={4} className={cn("h-full overflow-hidden rounded-3xl", dark && "on-dark text-white", className)}>
      <div className="relative z-10 flex h-full flex-col p-6 sm:p-7">
        <h3 className="text-[26px] leading-tight">{title}</h3>
        <p className="mt-1.5 text-lg leading-snug">{text}</p>
        <div className="my-6 flex flex-1 flex-col justify-center">{children}</div>
        <Link href={`/free-tools/${slug}`} className="group inline-flex items-center gap-2 self-start py-1 text-lg font-semibold underline decoration-2 underline-offset-[6px]">Open the tool<ArrowRight aria-hidden="true" className="h-5 w-5 transition-transform group-hover:translate-x-1" /></Link>
      </div>
    </TiltCard>
  );
}

function Typing() {
  const [typed, setTyped] = useState("");
  const [start, setStart] = useState(0);
  const [speed, setSpeed] = useState<number | null>(null);
  const done = typed.length >= LINE.length;
  return (
    <div>
      <p aria-hidden="true" className="font-mono text-[clamp(20px,2.2vw,28px)] leading-snug">
        {LINE.split("").map((c, i) => <span key={i} className={i < typed.length ? (typed[i] === c ? "text-brand-300" : "rounded bg-rose-700 text-white") : i === typed.length ? "border-b-2 border-white" : "text-white/75"}>{c}</span>)}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <input
          value={typed} disabled={done} aria-label={`Type this line: ${LINE}`} placeholder="Type the line here" autoComplete="off" autoCapitalize="off" spellCheck={false}
          onChange={(e) => { const v = e.target.value.slice(0, LINE.length), t = Date.now(); if (!start) setStart(t); setTyped(v); if (v.length >= LINE.length) setSpeed(Math.round([...v].filter((c, i) => c === LINE[i]).length / 5 / Math.max((t - (start || t)) / 60000, 0.02))); }}
          className="min-h-14 min-w-0 flex-[1_1_240px] rounded-full border border-white/40 bg-white/10 px-6 text-lg text-white outline-none placeholder:text-white/80 focus:border-white focus:bg-white/15"
        />
        <p aria-live="polite" className="text-lg font-semibold">{done ? <><b className="font-display text-3xl">{speed}</b> words a minute</> : "Your speed shows here"}</p>
        {done && <button type="button" onClick={() => { setTyped(""); setStart(0); setSpeed(null); }} className="h-11 cursor-pointer rounded-full bg-white px-5 text-lg font-semibold text-slate-900">Try again</button>}
      </div>
    </div>
  );
}

function Marks() {
  const [got, setGot] = useState("845");
  const [total, setTotal] = useState("1100");
  const p = Number(total) > 0 ? Math.min(100, Math.max(0, (Number(got) / Number(total)) * 100)) : 0;
  const box = "mt-1.5 h-13 w-full rounded-xl border border-slate-500 bg-white px-4 text-xl font-semibold tabular-nums text-slate-900 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-300";
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#fff" strokeWidth="13" /><motion.circle cx="60" cy="60" r="50" fill="none" stroke="#0a5fe0" strokeWidth="13" strokeLinecap="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: p / 100 }} animate={{ pathLength: p / 100 }} transition={{ type: "spring", stiffness: 70, damping: 18 }} /></svg>
        <b aria-live="polite" className="absolute inset-0 grid place-items-center font-display text-3xl tabular-nums">{p.toFixed(1)}%</b>
      </div>
      <div className="grid min-w-0 flex-[1_1_150px] gap-3">
        <label className="text-lg font-semibold">Your marks<input inputMode="numeric" value={got} onChange={(e) => setGot(e.target.value.replace(/\D/g, "").slice(0, 5))} className={box} /></label>
        <label className="text-lg font-semibold">Total marks<input inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, "").slice(0, 5))} className={box} /></label>
      </div>
    </div>
  );
}

const Sheet = ({ x, r, delay }: { x: number; r: number; delay: number }) => (
  <motion.span animate={{ x: [x, 0, 0, x], rotate: [r, 0, 0, r] }} transition={{ ...loop, delay, times: [0, 0.35, 0.7, 1] }} className="absolute left-1/2 top-0 -ml-12 grid h-32 w-24 content-start gap-2 rounded-lg bg-white p-3 pt-4 shadow-[0_14px_30px_-10px_rgb(5_24_84/0.7)]">
    <i className="h-2 w-3/5 rounded bg-brand-600" /><i className="h-1.5 rounded bg-brand-200" /><i className="h-1.5 rounded bg-brand-200" /><i className="h-1.5 w-4/5 rounded bg-brand-200" /><i className="h-1.5 rounded bg-brand-200" />
  </motion.span>
);

/** Two tools that work right here, three that show what they do, then every other tool by kind. */
export function FreeToolsShow() {
  const [kind, setKind] = useState(CATEGORIES[0].id);
  return (
    <section id="free-tools" className="scroll-mt-20 bg-white py-20 lg:py-32" aria-labelledby="free-h">
      <MotionConfig reducedMotion="user">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <h2 id="free-h" className="max-w-[12em] text-[clamp(34px,4.6vw,62px)] leading-[1.04] text-slate-900">Free tools we made for students</h2>
            <p className="max-w-sm text-xl leading-relaxed text-slate-700">{FREE_TOOLS.length} tools for study, PDFs and pictures. No account, and your files stay on your device.</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
            <div className="lg:col-span-7"><Tile slug="typing-test" title="Typing speed test" text="Try it now. Type this line." className="night"><Typing /></Tile></div>
            <div className="lg:col-span-5"><Tile dark={false} slug="percentage-calculator" title="Marks and percentage" text="Change the numbers and see your result." className="bg-[linear-gradient(160deg,#d9ebff,#a3d1ff)] text-slate-900"><Marks /></Tile></div>
            <div className="lg:col-span-4"><Tile slug="merge-pdf" title="Merge PDF" text="Put many files into one." className="bg-[linear-gradient(160deg,#1a6dee,#083a94)]"><div aria-hidden="true" className="relative mx-auto h-36 w-full"><Sheet x={-82} r={-10} delay={0} /><Sheet x={82} r={10} delay={0} /><Sheet x={0} r={0} delay={0} /></div></Tile></div>
            <div className="lg:col-span-4">
              <Tile dark={false} slug="background-remover" title="Background remover" text="White or blue background for your photo." className="bg-[linear-gradient(160deg,#eef6ff,#c4dfff)] text-slate-900">
                <div aria-hidden="true" className="relative mx-auto h-40 w-40 overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#fff_0_25%,#d9ebff_0_50%)] bg-[length:20px_20px]">
                  <motion.span animate={{ clipPath: ["inset(0 0 0 0)", "inset(0 0 0 100%)", "inset(0 0 0 100%)", "inset(0 0 0 0)"] }} transition={{ ...loop, times: [0, 0.4, 0.75, 1] }} className="absolute inset-0 bg-[linear-gradient(135deg,#0a5fe0,#5cb6ff_60%,#0b2a5b)]" />
                  <span className="absolute left-1/2 top-7 h-14 w-14 -translate-x-1/2 rounded-full bg-slate-900" /><span className="absolute -bottom-9 left-1/2 h-24 w-28 -translate-x-1/2 rounded-[44%] bg-slate-900" />
                </div>
              </Tile>
            </div>
            <div className="lg:col-span-4">
              <Tile slug="qr-code-generator" title="QR code maker" text="For links, WhatsApp and Wi-Fi. Scan this one." className="bg-[linear-gradient(160deg,#2b303b,#0a0b0e)]">
                <div className="mx-auto rounded-2xl bg-white p-4">
                  <motion.svg initial={{ opacity: 0, scale: 0.7, rotate: -8 }} whileInView={{ opacity: 1, scale: 1, rotate: 0 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 160, damping: 14 }} viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`} role="img" aria-label="QR code that opens theskilltek.com" className="h-32 w-32" shapeRendering="crispEdges"><path d={QR_PATH} fill="#111318" /></motion.svg>
                </div>
              </Tile>
            </div>

            <div className="rounded-3xl bg-brand-50 p-5 sm:p-8 lg:col-span-7">
              <div role="group" aria-label="Kind of tool" className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button key={c.id} type="button" aria-pressed={c.id === kind} onClick={() => setKind(c.id)} className={cn("relative h-12 cursor-pointer rounded-full px-5 text-lg font-semibold transition-colors", c.id === kind ? "text-white" : "bg-white text-slate-900 hover:bg-brand-100")}>
                    {c.id === kind && <motion.span layoutId="kind" transition={{ type: "spring", stiffness: 380, damping: 32 }} className="absolute inset-0 rounded-full bg-gradient-to-b from-brand-500 to-brand-700" />}<span className="relative">{c.name}</span>
                  </button>
                ))}
              </div>
              <ul key={kind} className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {toolsIn(kind).map((t, i) => {
                  const Icon = TOOL_ICONS[t.icon];
                  return (
                    <motion.li key={t.slug} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.035, duration: 0.35 }}>
                      <Link href={`/free-tools/${t.slug}`} className="group flex h-full items-center gap-4 rounded-2xl bg-white p-3 text-slate-900 transition-shadow duration-300 hover:shadow-[0_16px_34px_-18px_rgb(10_73_189/0.7)]">
                        <span className="grid h-13 w-13 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-brand-500 to-brand-700 text-white transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105"><Icon className="h-6 w-6" /></span>
                        <span className="min-w-0"><b className="block text-lg font-semibold leading-tight">{t.name}</b><span className="mt-0.5 block text-base leading-snug text-slate-700">{t.short}</span></span>
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            </div>
            <div className="sky-band on-dark rounded-3xl p-3 text-white sm:p-5 lg:col-span-5 lg:self-start">
              <div className="px-3 pb-5 pt-3"><h3 className="text-[28px]">Try a short quiz</h3><p className="mt-1.5 text-lg">It works like a quiz in the student portal.</p></div>
              <SampleQuiz />
            </div>
          </div>
        </div>
      </MotionConfig>
    </section>
  );
}
