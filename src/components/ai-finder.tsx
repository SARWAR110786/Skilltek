"use client";

import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { ToolCard } from "@/components/tool-card";
import { AI_TOOLS } from "@/lib/ai-tools";
import { cn } from "@/lib/utils";

const JOBS: [string, string[]][] = [
  ["Study a topic", ["ChatGPT", "Gemini", "Perplexity", "Gemini Notebook", "Claude", "Quizlet", "DeepSeek", "Consensus"]],
  ["Write better", ["Grammarly", "QuillBot", "ChatGPT", "Claude", "Wordtune", "Rytr", "Writesonic", "Jasper"]],
  ["Make slides", ["Gamma", "Canva AI", "Beautiful.ai", "Gemini", "Claude", "Microsoft Copilot", "Manus", "Notion AI"]],
  ["Make pictures", ["Canva AI", "Google Nano Banana", "Leonardo AI", "Ideogram", "Adobe Firefly", "Midjourney", "Recraft", "Remove.bg"]],
  ["Make videos", ["CapCut", "Runway", "Kling AI", "Google Veo", "HeyGen", "Pika", "InVideo AI", "Opus Clip"]],
  ["Write code", ["Google AI Studio", "GitHub Copilot", "Replit", "Lovable", "Bolt", "Grok Build (Cursor)", "Claude Code", "v0"]],
  ["Make a voice", ["ElevenLabs", "Murf AI", "Adobe Podcast", "Suno", "Udio", "TurboScribe", "Descript", "Mubert"]],
  ["Automate work", ["n8n", "Make", "Zapier", "Botpress", "Voiceflow", "Gumloop", "Flowise", "Lindy"]],
];
const find = (name: string) => AI_TOOLS.find((t) => t.name === name)!;

/** "What do you want to do?" picks the tools. The full list with search is on its own page. */
export function AiFinder() {
  const [job, setJob] = useState(0);
  return (
    <section id="ai-tools" className="scroll-mt-20 bg-white pb-20 pt-16 lg:pb-32 lg:pt-20" aria-labelledby="ai-h">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <h2 id="ai-h" className="max-w-[12em] text-[clamp(34px,4.6vw,62px)] leading-[1.04] text-slate-900">Which AI tool do you need today?</h2>
          <p className="max-w-sm text-xl leading-relaxed text-slate-700">Choose your work. We show the tools, what each one does, and if it is free.</p>
        </div>
        <div role="group" aria-label="What do you want to do?" className="mt-9 flex flex-wrap gap-2.5">
          {JOBS.map(([name], i) => (
            <button key={name} type="button" aria-pressed={i === job} onClick={() => setJob(i)} className={cn("relative h-12 cursor-pointer rounded-full px-5 text-lg font-semibold transition-colors", i === job ? "text-white" : "bg-brand-50 text-slate-900 hover:bg-brand-100")}>
              {i === job && <motion.span layoutId="job" transition={{ type: "spring", stiffness: 380, damping: 32 }} className="absolute inset-0 rounded-full bg-gradient-to-b from-brand-500 to-brand-700" />}
              <span className="relative">{name}</span>
            </button>
          ))}
        </div>
        <MotionConfig reducedMotion="user">
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            <AnimatePresence mode="popLayout" initial={false}>
              {JOBS[job][1].map((name, i) => (
                <motion.li key={name} layout className={i > 4 ? "max-sm:hidden" : undefined} initial={{ opacity: 0, scale: 0.86, y: 26 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", stiffness: 300, damping: 26, delay: i * 0.035 }}>
                  <ToolCard tool={find(name)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </MotionConfig>
        <div className="mt-9 flex flex-wrap items-center justify-between gap-5">
          <p className="max-w-xl text-lg text-slate-600">Free plan means you can start for free, with limits. Prices can change, so check the tool&apos;s website.</p>
          <Link href="/ai-tools" className="group inline-flex h-14 items-center gap-2 rounded-full bg-slate-900 px-8 text-lg font-semibold text-white transition-colors hover:bg-brand-700">See all {AI_TOOLS.length} AI tools<ArrowRight aria-hidden="true" className="h-5 w-5 transition-transform group-hover:translate-x-1" /></Link>
        </div>
      </div>
    </section>
  );
}
