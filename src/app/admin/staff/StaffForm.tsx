"use client";

import { useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { AREAS, JOBS } from "@/lib/staff-areas";
import { cn } from "@/lib/utils";
import { saveStaffLogin } from "./actions";

export type StaffRow = { id: string; name: string; email: string; phone: string; job: string; areas: string[]; mayDelete: boolean; active: boolean };

export function StaffForm({ staff }: { staff?: StaffRow }) {
  const [job, setJob] = useState(staff?.job ?? ""), [areas, setAreas] = useState<string[]>(staff?.areas ?? []);
  const tick = "flex min-h-11 cursor-pointer items-center gap-3", box = "h-5 w-5 shrink-0 accent-brand-600";
  return (
    <form action={saveStaffLogin} className="grid gap-5 sm:grid-cols-2">
      {staff && <input type="hidden" name="id" value={staff.id} />}
      <Field label="Name"><Input name="name" defaultValue={staff?.name} minLength={2} maxLength={80} required /></Field>
      <Field label="Phone"><Input name="phone" type="tel" defaultValue={staff?.phone} placeholder="0300 1234567" /></Field>
      <Field label="Email"><Input name="email" type="email" defaultValue={staff?.email} autoComplete="off" required /></Field>
      <Field label={staff ? "New password" : "Password"} hint={staff ? "Leave it empty to keep the old one" : "At least 8 characters"}><Input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required={!staff} /></Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 font-semibold text-slate-800">Job</legend>
        <div className="flex flex-wrap gap-2">{JOBS.map((j) => <button key={j.name} type="button" aria-pressed={job === j.name} onClick={() => { setJob(j.name); setAreas(j.areas); }} className={cn("min-h-11 cursor-pointer rounded-lg border px-4 font-semibold transition-colors", job === j.name ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-brand-500 hover:text-brand-700")}>{j.name}</button>)}</div>
        <div className="mt-3"><Input name="job" aria-label="Job name" value={job} onChange={(e) => setJob(e.target.value)} maxLength={40} placeholder="Or write another job" /></div>
      </fieldset>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 font-semibold text-slate-800">What can this person open?</legend>
        <div className="grid gap-x-6 sm:grid-cols-2">{AREAS.map((a) => <label key={a.key} className={tick}><input type="checkbox" name="area" value={a.key} checked={areas.includes(a.key)} onChange={(e) => setAreas((l) => e.target.checked ? [...l, a.key] : l.filter((k) => k !== a.key))} className={box} />{a.name}</label>)}</div>
        <p className="mt-2 text-slate-500">Settings, Activity and Staff logins are only for you.</p>
      </fieldset>
      <div className="border-t border-slate-200 pt-3 sm:col-span-2">
        <label className={tick}><input type="checkbox" name="mayDelete" defaultChecked={staff?.mayDelete} className={box} />Can also delete</label>
        {staff && <label className={tick}><input type="checkbox" name="active" defaultChecked={staff.active} className={box} />Can sign in</label>}
      </div>
      <div className="sm:col-span-2"><Button type="submit">{staff ? "Save changes" : "Add staff login"}</Button></div>
    </form>
  );
}
