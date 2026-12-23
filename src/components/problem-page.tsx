import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** One plain page for every problem: what happened and what to do next. */
export function ProblemPage({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <main className="site min-h-screen bg-white px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-[1280px]">
        <Link href="/" aria-label="SkillTek Institute home" className="inline-flex items-center gap-3 py-2 text-slate-900"><Logo className="h-7 w-auto" /><span className="font-display text-2xl font-semibold leading-none">Institute</span></Link>
        <h1 className="mt-20 text-[clamp(38px,4.6vw,60px)] text-slate-900">{title}</h1>
        <p className="mt-4 max-w-xl text-xl leading-relaxed text-slate-700">{text}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-lg">
          {action}
          <Link href="/" className="py-2 font-semibold text-brand-600 underline underline-offset-4">Go to the home page</Link>
        </div>
      </div>
    </main>
  );
}
export const problemButton = "inline-flex h-12 cursor-pointer items-center rounded-lg bg-brand-600 px-6 text-lg font-semibold text-white transition-colors hover:bg-brand-700";
