"use client";

import { startTransition, useState } from "react";
import { Button, Select } from "@/components/ui";
import { noteReminder } from "./actions";

export type Debtor = { id: string; name: string; roll: string; courseId: string; owes: string; late: boolean; to: string | null; text: string; today: boolean };

/** One student after another: each press opens the next WhatsApp chat with the message typed. A person presses send there. */
export function RemindAll({ people, courses }: { people: Debtor[]; courses: { id: string; title: string }[] }) {
  const [course, setCourse] = useState(""), [late, setLate] = useState(false);
  const [sent, setSent] = useState<string[]>([]), [skipped, setSkipped] = useState<string[]>([]);
  const list = people.filter((p) => (!course || p.courseId === course) && (!late || p.late));
  const wait = list.filter((p) => p.to && !p.today && !sent.includes(p.id) && !skipped.includes(p.id)), next = wait[0], here = list.filter((p) => sent.includes(p.id)).length;
  const state = (p: Debtor) => sent.includes(p.id) ? "Opened" : !p.to ? "No WhatsApp number" : p.today ? "Reminded today" : skipped.includes(p.id) ? "Skipped" : p === next ? "Next" : "Waiting";
  const add = (id: string) => { setSent((s) => [...s, id]); startTransition(() => noteReminder(id)); };

  if (!people.length) return <p className="py-6 text-slate-600">Nobody owes a fee now.</p>;
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Select aria-label="Class" value={course} onChange={(e) => setCourse(e.target.value)}><option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select>
        <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} className="h-5 w-5 accent-brand-600" />Only after the due date</label>
      </div>
      <div className="rounded-lg border border-brand-200 bg-brand-50 p-5" aria-live="polite">
        {next ? (
          <>
            <p className="text-slate-700">{here} opened, {wait.length} left</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{next.name}, {next.owes}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`https://wa.me/${next.to}?text=${encodeURIComponent(next.text)}`} target="fee-reminders" rel="noopener" onClick={() => add(next.id)} className="inline-flex min-h-12 items-center rounded-lg bg-brand-600 px-6 font-semibold text-white transition-colors hover:bg-brand-700">Open WhatsApp</a>
              <Button type="button" variant="secondary" className="min-h-12" onClick={() => setSkipped((s) => [...s, next.id])}>Skip</Button>
            </div>
            <p className="mt-3 text-slate-600">The message is already written. Press send in WhatsApp, come back here, and the next student is ready.</p>
          </>
        ) : <p className="text-lg font-semibold text-slate-900">{list.length ? (here ? `Finished. ${here} ${here === 1 ? "reminder" : "reminders"} opened.` : "Nobody is left to remind today.") : "Nobody owes a fee for this choice."}</p>}
      </div>
      <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
        {list.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
            <span className="min-w-0"><span className="block font-medium text-slate-900">{p.name}</span><span className="block text-[15px] text-slate-500">{p.roll}, {p.owes}</span></span>
            <span className={p === next ? "font-semibold text-brand-700" : "text-slate-500"}>{state(p)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
