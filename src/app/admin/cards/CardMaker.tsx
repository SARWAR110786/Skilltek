"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { COLOURS, DESIGNS, fieldsFor, KINDS, type Group } from "@/lib/card-kinds";
import { cn } from "@/lib/utils";
import { issueCards } from "./actions";

export type Pupil = { id: string; name: string; roll: string; course: string; courseId: string; status: string; photo: boolean };
export type Saved = { title: string; design: string; portrait: boolean; colour: string; words: string; back: boolean; on: string[]; valid: string };

const pill = "min-h-11 cursor-pointer rounded-lg border px-4 font-semibold transition-colors";
const chosen = "border-brand-600 bg-brand-600 text-white", free = "border-slate-300 bg-white text-slate-700 hover:border-brand-500 hover:text-brand-700";

function Step({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return <Card className="min-w-0 p-5"><h2 className="text-lg font-semibold text-slate-900">{title}</h2>{note && <p className="text-slate-500">{note}</p>}<div className="mt-4">{children}</div></Card>;
}
/** The drawing comes from our own server and holds only shapes. */
const Drawing = ({ svg, className }: { svg?: string; className?: string }) => svg ? <div className={cn("[&>svg]:block [&>svg]:h-auto [&>svg]:w-full", className)} dangerouslySetInnerHTML={{ __html: svg }} /> : <div className={cn("rounded bg-slate-100 motion-safe:animate-pulse", className)} />;

export function CardMaker({ group, kind, saved, colour, pupils, courses, today, until, sign }: { group: Group; kind: string; saved: Saved | null; colour: string; pupils: Pupil[]; courses: { id: string; title: string }[]; today: string; until: string; sign: string }) {
  const router = useRouter();
  const it = KINDS.find((k) => k.key === kind)!, designs = DESIGNS[group], colours = COLOURS.some((c) => c.key === colour) ? COLOURS : [{ key: colour, name: "Your colour" }, ...COLOURS];
  const [look, setLook] = useState({ title: saved?.title ?? it.title, design: saved?.design ?? designs[0].key, portrait: saved?.portrait ?? false, colour: saved?.colour ?? colour, words: saved?.words ?? "", back: saved?.back ?? false });
  const [on, setOn] = useState(() => new Set(saved?.on ?? it.on));
  const [date, setDate] = useState(today), [valid, setValid] = useState(saved?.valid && saved.valid > today ? saved.valid : until);
  const [course, setCourse] = useState(""), [find, setFind] = useState(""), [picked, setPicked] = useState<Set<string>>(new Set());
  const [made, setMade] = useState<{ designs: Record<string, string>; back: string | null } | null>(null), [failed, setFailed] = useState(false);

  const list = useMemo(() => { const q = find.trim().toLowerCase(); return pupils.filter((p) => (!course || p.courseId === course) && (!q || `${p.name} ${p.roll}`.toLowerCase().includes(q))); }, [pupils, course, find]);
  const all = list.length > 0 && list.every((p) => picked.has(p.id)), first = pupils.find((p) => picked.has(p.id)) ?? list[0];
  const noPhoto = on.has("photo") ? pupils.filter((p) => picked.has(p.id) && !p.photo).length : 0;

  const query = useDeferredValue(new URLSearchParams({ kind, title: look.title, portrait: look.portrait ? "yes" : "", colour: look.colour, words: look.words, back: look.back ? "yes" : "", design: look.design, on: [...on].join(","), date, valid, student: first?.id ?? "" }).toString());
  useEffect(() => {
    const stop = new AbortController(), wait = setTimeout(() => {
      fetch(`/api/cards/preview?${query}`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((j) => { setMade(j); setFailed(false); }).catch((e) => { if (e.name !== "AbortError") setFailed(true); });
    }, 220);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [query]);

  const set = (p: Partial<typeof look>) => setLook((l) => ({ ...l, ...p }));
  const flip = <T,>(s: Set<T>, v: T) => { const n = new Set(s); if (!n.delete(v)) n.add(v); return n; };
  const what = it.title.toLowerCase();

  return (
    <form action={issueCards} className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="design" value={look.design} /><input type="hidden" name="portrait" value={look.portrait ? "yes" : ""} /><input type="hidden" name="colour" value={look.colour} /><input type="hidden" name="back" value={look.back ? "yes" : ""} /><input type="hidden" name="on" value={[...on].join(",")} />
      {[...picked].map((id) => <input key={id} type="hidden" name="student" value={id} />)}

      <div className="contents lg:col-start-1 lg:block lg:space-y-4">
        <div className="max-lg:order-1"><Step title={group === "card" ? "Which card?" : "Which certificate?"}>
          <div className="flex flex-wrap gap-2">{KINDS.filter((k) => k.group === group).map((k) => <button key={k.key} type="button" aria-pressed={k.key === kind} onClick={() => router.push(`?kind=${k.key}`, { scroll: false })} className={cn(pill, k.key === kind ? chosen : free)}>{k.name}</button>)}</div>
        </Step></div>

        <div className="max-lg:order-2"><Step title="Choose a design">
          <div className={cn("grid gap-3", look.portrait ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4")}>
            {designs.map((d) => (
              <button key={d.key} type="button" aria-pressed={d.key === look.design} onClick={() => set({ design: d.key })} className={cn("min-w-0 cursor-pointer rounded-lg border-2 bg-slate-100 p-1.5 text-left transition-colors", d.key === look.design ? "border-brand-600" : "border-transparent hover:border-brand-300")}>
                <Drawing svg={made?.designs[d.key]} className={look.portrait ? (group === "card" ? "aspect-[54/86]" : "aspect-[210/297]") : group === "card" ? "aspect-[86/54]" : "aspect-[297/210]"} />
                <span className={cn("mt-1 block px-1 text-[15px]", d.key === look.design ? "font-semibold text-brand-700" : "text-slate-600")}>{d.name}</span>
              </button>
            ))}
          </div>
        </Step></div>

        <div className="max-lg:order-4"><Step title="What should be on it?" note="The name and roll number are always there">
          <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
            {fieldsFor(group).map((f) => <label key={f.key} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={on.has(f.key)} onChange={() => setOn((s) => flip(s, f.key))} className="h-5 w-5 shrink-0 accent-brand-600" />{f.name}</label>)}
            {group === "card" && <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={look.back} onChange={() => set({ back: !look.back })} className="h-5 w-5 shrink-0 accent-brand-600" />Back side</label>}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Title"><Input name="title" value={look.title} onChange={(e) => set({ title: e.target.value })} maxLength={60} required /></Field>
            <Field label="Date"><Input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
            {on.has("valid") && <Field label="Valid until"><Input name="valid" type="date" value={valid} onChange={(e) => setValid(e.target.value)} required /></Field>}
            {group === "certificate" && <div className="sm:col-span-2"><Field label="Your own words" hint="Leave it empty to use the ready words"><Textarea name="words" rows={2} value={look.words} onChange={(e) => set({ words: e.target.value })} maxLength={300} placeholder="has won the first position in the typing test." /></Field></div>}
          </div>
        </Step></div>

        <div className="max-lg:order-5"><Step title="Choose the students">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select aria-label="Course" value={course} onChange={(e) => setCourse(e.target.value)}><option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select>
            <Input aria-label="Search a student" type="search" placeholder="Name or roll number" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
          </div>
          <label className="mt-3 flex min-h-12 cursor-pointer items-center gap-3 rounded-t-lg border border-slate-200 bg-slate-50 px-4 font-semibold text-slate-900">
            <input type="checkbox" checked={all} disabled={!list.length} onChange={() => setPicked((s) => { const n = new Set(s); for (const p of list) if (all) n.delete(p.id); else n.add(p.id); return n; })} className="h-5 w-5 accent-brand-600" />
            {course || find ? `All ${list.length} in this list` : `All ${list.length} students`}
          </label>
          <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto rounded-b-lg border border-t-0 border-slate-200" tabIndex={0} aria-label="Students">
            {list.map((p) => (
              <li key={p.id}><label className="flex min-h-13 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-slate-50">
                <input type="checkbox" checked={picked.has(p.id)} onChange={() => setPicked((s) => flip(s, p.id))} className="h-5 w-5 shrink-0 accent-brand-600" />
                <span className="min-w-0 flex-1"><span className="block font-medium text-slate-900">{p.name}</span><span className="block text-[15px] text-slate-500">{p.roll}{p.course && `, ${p.course}`}</span></span>
                <span className="shrink-0 text-right text-[15px] text-slate-500">{on.has("photo") && !p.photo ? "No photo" : p.status}</span>
              </label></li>
            ))}
            {!list.length && <li className="px-4 py-8 text-center text-slate-500">No student found.</li>}
          </ul>
        </Step></div>
      </div>

      <div className="max-lg:order-3 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Preview</h2>
            <div className="flex rounded-lg border border-slate-300 p-1" role="group" aria-label="Shape">{[[false, "Landscape"], [true, "Portrait"]].map(([v, l]) => <button key={String(l)} type="button" aria-pressed={look.portrait === v} onClick={() => set({ portrait: v as boolean })} className={cn("min-h-10 cursor-pointer rounded-md px-3 font-semibold transition-colors", look.portrait === v ? "bg-brand-600 text-white" : "text-slate-600 hover:text-brand-700")}>{l}</button>)}</div>
          </div>
          <div className="mt-4 rounded-lg bg-slate-200 p-3 sm:p-4" aria-label={`Preview of the ${what}`} role="img">
            <Drawing svg={made?.designs[look.design]} className={cn("mx-auto", look.portrait ? "max-w-60" : "", !made && (look.portrait ? "aspect-[2/3]" : "aspect-[3/2]"))} />
            {look.back && <Drawing svg={made?.back ?? undefined} className={cn("mx-auto mt-3", look.portrait ? "max-w-60" : "")} />}
          </div>
          {failed && <p role="alert" className="mt-2 text-rose-700">The preview could not load. Please check your internet.</p>}
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Colour">
            {colours.map((c) => <button key={c.key} type="button" title={c.name} aria-label={c.name} aria-pressed={c.key === look.colour} onClick={() => set({ colour: c.key })} className={cn("h-11 w-11 cursor-pointer rounded-full border-4 border-white outline-2 outline-offset-0 transition-[outline-color]", c.key === look.colour ? "outline-brand-600" : "outline-slate-300 hover:outline-brand-400")} style={{ background: c.key }} />)}
          </div>
          <p className="mt-4 text-slate-600">{sign}</p>
        </Card>
        <div className="mt-4 max-lg:hidden"><Issue n={picked.size} noPhoto={noPhoto} /></div>
      </div>
      <div className="max-lg:order-6 lg:hidden"><Issue n={picked.size} noPhoto={noPhoto} /></div>
    </form>
  );
}

function Issue({ n, noPhoto }: { n: number; noPhoto: number }) {
  return (
    <div>
      <Button type="submit" disabled={!n} className="min-h-13 w-full text-lg">{n ? `Issue to ${n} ${n === 1 ? "student" : "students"}` : "Choose students to issue"}</Button>
      {noPhoto > 0 && <p className="mt-2 text-slate-600">{noPhoto === 1 ? "1 student has" : `${noPhoto} students have`} no photo yet. You can add photos first in Student photos.</p>}
    </div>
  );
}
