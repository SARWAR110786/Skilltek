"use client";

import { useState } from "react";
import { AskButton } from "@/components/ask";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { FIELDS, LETTER_KINDS, TITLES, letterSubject, writeLetter, type Details, type LetterKind } from "@/lib/letters";
import { saveLetter } from "./actions";

export type Person = { id: string; name: string; job: string; salary: number | null; joined: string };
export type Saved = { id: string; kind: LetterKind; staffId: string; toTitle: string; toName: string; job: string; date: string; subject: string; body: string; signName: string; signJob: string; details: Details };

/** The words are written from the details while you type, until somebody changes them by hand. */
export function LetterForm({ people, institute, today, signer, saved }: { people: Person[]; institute: string; today: string; signer: { name: string; job: string }; saved?: Saved }) {
  const [kind, setKind] = useState<LetterKind>(saved?.kind ?? "OFFER");
  const [who, setWho] = useState({ staffId: saved?.staffId ?? "", title: saved?.toTitle ?? "Mr.", name: saved?.toName ?? "", job: saved?.job ?? "" });
  const [d, setD] = useState<Details>(saved?.details ?? { level: "First" });
  const auto = writeLetter(kind, { ...who, institute }, d), autoSubject = letterSubject(kind, d);
  const [body, setBody] = useState<string | null>(saved && saved.body !== auto ? saved.body : null);
  const [subject, setSubject] = useState<string | null>(saved && saved.subject !== autoSubject ? saved.subject : null);

  function choose(id: string) {
    const p = people.find((x) => x.id === id);
    setWho((w) => ({ ...w, staffId: id, name: p?.name ?? "", job: p?.job ?? "" }));
    setD((x) => ({ ...x, salary: p?.salary ? String(p.salary) : "", from: p?.joined ?? "", start: p?.joined ?? "" }));
  }
  const set = (key: string, value: string) => setD((x) => ({ ...x, [key]: value }));

  return (
    <form action={saveLetter} className="grid gap-4 sm:grid-cols-2">
      {saved && <input type="hidden" name="id" value={saved.id} />}
      <fieldset className="col-span-full">
        <legend className="mb-1.5 font-semibold text-slate-800">Which letter</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(LETTER_KINDS) as LetterKind[]).map((k) => (
            <label key={k} className="cursor-pointer rounded-lg border border-slate-300 px-4 py-3 transition-colors hover:border-brand-600 has-checked:border-brand-600 has-checked:bg-brand-50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              <span className="block font-semibold text-slate-900">{LETTER_KINDS[k].name}</span><span className="block text-base text-slate-600">{LETTER_KINDS[k].what}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Person" hint="For an offer, choose somebody new"><Select name="staffId" value={who.staffId} onChange={(e) => choose(e.target.value)}><option value="">Somebody new</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.job ? `, ${p.job}` : ""}</option>)}</Select></Field>
      <Field label="Date" required><Input name="date" type="date" required defaultValue={saved?.date ?? today} /></Field>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
        <Field label="Title"><Select name="toTitle" value={who.title} onChange={(e) => setWho({ ...who, title: e.target.value })}>{TITLES.map((t) => <option key={t}>{t}</option>)}<option value="">None</option></Select></Field>
        <Field label="Name" required><Input name="toName" required minLength={2} maxLength={80} value={who.name} onChange={(e) => setWho({ ...who, name: e.target.value })} /></Field>
      </div>
      <Field label="Job" required><Input name="job" required maxLength={80} value={who.job} onChange={(e) => setWho({ ...who, job: e.target.value })} placeholder="e.g. Computer teacher" /></Field>
      {FIELDS.filter((x) => x.for.includes(kind)).map((x) => {
        const p = { name: x.key, required: x.need, value: d[x.key] ?? "", placeholder: x.placeholder, onChange: (e: { target: { value: string } }) => set(x.key, e.target.value) };
        return (
          <div key={x.key} className={x.type === "long" ? "col-span-full" : undefined}>
            <Field label={x.label} required={x.need} hint={x.hint}>
              {x.type === "long" ? <Textarea rows={2} maxLength={1000} {...p} /> : x.type === "choice" ? <Select name={x.key} value={d[x.key] || x.options![0]} onChange={p.onChange}>{x.options!.map((o) => <option key={o}>{o}</option>)}</Select>
                : x.type === "date" ? <Input type="date" {...p} /> : x.type === "text" ? <Input maxLength={120} {...p} /> : <Input type="number" min={0} step={x.type === "money" ? "any" : 1} {...p} />}
            </Field>
          </div>
        );
      })}
      <div className="col-span-full mt-2 border-t border-slate-200 pt-5">
        <Field label="Heading" required><Input name="subject" required maxLength={100} value={subject ?? autoSubject} onChange={(e) => setSubject(e.target.value)} /></Field>
      </div>
      <div className="col-span-full">
        <Field label="The letter" required hint="You can change every word. The name, date and signature are added by themselves."><Textarea name="body" required minLength={20} maxLength={8000} rows={12} value={body ?? auto} onChange={(e) => setBody(e.target.value)} /></Field>
        {body !== null && body !== auto && <button type="button" className="btn-row mt-2 min-h-11 px-4" onClick={() => { setBody(null); setSubject(null); }}>Write it again from the details above</button>}
      </div>
      <Field label="Signed by" required><Input name="signName" required minLength={2} maxLength={80} defaultValue={saved?.signName ?? signer.name} /></Field>
      <Field label="Their job"><Input name="signJob" maxLength={80} defaultValue={saved?.signJob ?? signer.job} placeholder="e.g. Principal" /></Field>
      <div className="form-end"><AskButton ask={saved ? "Save these changes?" : "Save this letter?"} yes="Yes, save">Save letter</AskButton></div>
    </form>
  );
}
