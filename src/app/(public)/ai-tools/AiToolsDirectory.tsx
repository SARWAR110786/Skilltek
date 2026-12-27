"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { ToolCard } from "@/components/tool-card";
import { AI_TOOLS, AI_TOOL_CATEGORIES } from "@/lib/ai-tools";
import { cn } from "@/lib/utils";

const PAGE = 24;
const PRICES = ["Any price", "Free", "Free plan", "Paid"] as const;

/** Every tool, with search, kind of work and price. */
export function AiToolsDirectory() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [price, setPrice] = useState<(typeof PRICES)[number]>("Any price");
  const [shown, setShown] = useState(PAGE);

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: AI_TOOLS.length };
    for (const t of AI_TOOLS) c[t.category] = (c[t.category] ?? 0) + 1;
    return c;
  }, []);
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AI_TOOLS.filter((t) => (category === "All" || t.category === category) && (price === "Any price" || t.price === price) && (!q || `${t.name} ${t.text} ${t.category} ${t.tags.join(" ")}`.toLowerCase().includes(q)));
  }, [query, category, price]);
  const reset = () => setShown(PAGE);

  return (
    <section id="ai-list" className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 lg:py-16">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <label className="relative block min-w-0 flex-[1_1_320px]">
          <Search aria-hidden="true" className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" />
          <input maxLength={100} value={query} onChange={(e) => { setQuery(e.target.value); reset(); }} placeholder="Search by name or by work, like video" aria-label="Search AI tools" className="min-h-14 w-full rounded-full border border-slate-400 bg-white pl-13 pr-14 text-lg text-slate-900 placeholder:text-slate-600" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-slate-700 hover:bg-brand-50"><X className="h-5 w-5" /></button>}
        </label>
        <div role="group" aria-label="Price" className="flex flex-wrap gap-1 rounded-full bg-brand-50 p-1.5">
          {PRICES.map((p) => <button key={p} type="button" aria-pressed={p === price} onClick={() => { setPrice(p); reset(); }} className={cn("h-11 cursor-pointer rounded-full px-4 text-lg font-semibold transition-colors", p === price ? "bg-slate-900 text-white" : "text-slate-900 hover:bg-brand-100")}>{p}</button>)}
        </div>
      </div>
      <div role="group" aria-label="Kind of work" className="mt-5 flex flex-wrap gap-2">
        {["All", ...AI_TOOL_CATEGORIES].map((c) => (
          <button key={c} type="button" aria-pressed={category === c} onClick={() => { setCategory(c); reset(); }} className={cn("h-11 cursor-pointer rounded-full px-4 text-[17px] font-semibold transition-colors", category === c ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white" : "bg-white text-slate-900 ring-1 ring-slate-300 hover:ring-brand-600")}>
            {c === "All" ? "All tools" : c} <span className="font-normal tabular-nums">{counts[c] ?? 0}</span>
          </button>
        ))}
      </div>
      <h2 className="sr-only">Tools</h2>
      <p aria-live="polite" className="mt-8 text-lg text-slate-700">Showing {Math.min(shown, found.length)} of {found.length} tools</p>
      {found.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-brand-50 p-10 text-center text-xl text-slate-900">No tool matches. Try another word, or choose &quot;All tools&quot; and &quot;Any price&quot;.</p>
      ) : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
          {found.slice(0, shown).map((t) => <li key={t.name}><ToolCard tool={t} tags /></li>)}
        </ul>
      )}
      {shown < found.length && <p className="mt-10 text-center"><button type="button" onClick={() => setShown(shown + PAGE)} className="h-14 cursor-pointer rounded-full bg-slate-900 px-8 text-lg font-semibold text-white transition-colors hover:bg-brand-700">Show more tools</button></p>}
      <p className="mt-10 max-w-3xl text-lg text-slate-600">Each tool opens on its own website. SkillTek is not connected to these companies. Free plan means you can start for free, with limits. Prices can change, so check the tool&apos;s website.</p>
    </section>
  );
}
