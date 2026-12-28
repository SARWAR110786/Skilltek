"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { Check, Loader2, Mail, Phone, UserRound } from "lucide-react";
import { submitEnquiry, type EnquiryState } from "@/app/(public)/admissions/actions";
import { INSTITUTE } from "@/lib/institute";
import { cn } from "@/lib/utils";
import { normalizePhone } from "@/lib/validation";

const FIELD =
  "min-h-15 w-full rounded-2xl border border-slate-400 bg-white text-xl text-slate-900 outline-none transition placeholder:text-slate-500 hover:border-slate-600 focus:border-brand-600 focus:ring-4 focus:ring-brand-200 aria-[invalid=true]:border-rose-700";

function Label({ text, optional, children }: { text: string; optional?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-lg font-semibold text-slate-900">{text}{optional && <span className="font-normal text-slate-600"> (if you want)</span>}</span>
      {children}
    </label>
  );
}

const phoneProblem = (value: string) => (!value.trim() ? "Please write your phone number" : normalizePhone(value) ? null : "The number needs 11 digits, like 03001234567");

/**
 * The admission form. Sending it saves the student in the portal (Admissions) and opens WhatsApp
 * with the same details written, so the office and the student can start talking at once.
 */
export function EnquiryForm({ courses, batches = [] }: { courses: { id: string; title: string }[]; batches?: { id: string; courseId: string; label: string; full: boolean }[] }) {
  const [state, formAction, pending] = useActionState<EnquiryState, FormData>(submitEnquiry, {});
  const [course, setCourse] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [chat, setChat] = useState("");
  const phoneBox = useRef<HTMLInputElement>(null);

  // A course chosen on another page arrives in the address and is already selected here.
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("course");
    if (id && courses.some((c) => c.id === id)) setCourse(id);
  }, [courses]);

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = phoneProblem(phone);
    setPhoneError(problem);
    if (problem) { phoneBox.current?.focus(); return; }
    const data = new FormData(event.currentTarget), of = (name: string) => String(data.get(name) ?? "").trim();
    const title = courses.find((c) => c.id === course)?.title;
    const text = ["Assalam o Alaikum, I want to apply for admission.", "", `Name: ${of("name")}`, `Phone: ${of("phone")}`, `Email: ${of("email")}`, title ? `Course: ${title}` : undefined, of("message") ? `Message: ${of("message")}` : undefined].filter((l) => l !== undefined).join("\n");
    const url = `${INSTITUTE.whatsapp}?text=${encodeURIComponent(text)}`;
    setChat(url);
    // Must open during the click itself, or the browser blocks it as a pop-up.
    window.open(url, "_blank", "noopener");
    formAction(data);
  }

  if (state.ok) {
    return (
      <div role="status" className="grid justify-items-center gap-4 py-10 text-center">
        <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 14 }} className="grid h-24 w-24 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-700 text-white"><Check className="h-12 w-12" strokeWidth={3} aria-hidden="true" /></motion.span>
        <h3 className="mt-2 text-4xl text-slate-900">We have your form</h3>
        <p className="max-w-md text-xl leading-relaxed text-slate-700">Press send in WhatsApp too, so we can reply to you there.</p>
        <a href={chat} target="_blank" rel="noopener" className="mt-2 inline-flex min-h-14 items-center rounded-full bg-slate-900 px-8 text-lg font-semibold text-white transition-colors hover:bg-brand-700">Open WhatsApp again</a>
      </div>
    );
  }

  const icon = "pointer-events-none absolute left-5 top-1/2 h-6 w-6 -translate-y-1/2 text-brand-600";
  return (
    <form onSubmit={send} className="grid gap-6">
      {state.error && <p role="alert" className="rounded-2xl bg-rose-50 px-5 py-4 text-lg text-rose-700">{state.error}</p>}
      {courses.length > 0 && courses.length <= 8 ? (
        <fieldset>
          <legend className="mb-2.5 text-lg font-semibold text-slate-900">Which course?</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {courses.map((c) => (
              <label key={c.id} className={cn("relative flex min-h-18 cursor-pointer items-center gap-4 rounded-2xl p-4 pr-5 text-lg font-semibold leading-snug transition duration-300 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600", course === c.id ? "bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-[0_18px_34px_-18px_rgb(10_73_189/0.9)]" : "bg-brand-50 text-slate-900 hover:bg-brand-100")}>
                <input type="radio" name="courseId" value={c.id} required checked={course === c.id} onChange={() => setCourse(c.id)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                <span aria-hidden="true" className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full", course === c.id ? "bg-white text-brand-700" : "bg-white ring-2 ring-slate-400")}>{course === c.id && <Check className="h-4 w-4" strokeWidth={3.5} />}</span>
                {c.title}
              </label>
            ))}
          </div>
        </fieldset>
      ) : courses.length > 0 && (
        <Label text="Which course?">
          <select name="courseId" required value={course} onChange={(e) => setCourse(e.target.value)} className={cn(FIELD, "cursor-pointer px-5")}><option value="">Choose a course</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        </Label>
      )}
      {batches.filter((b) => b.courseId === course).length > 1 && (
        <Label text="Which batch?">
          <select key={course} name="batchId" required defaultValue="" className={cn(FIELD, "cursor-pointer px-5")}>
            <option value="" disabled>Choose a time</option>
            {batches.filter((b) => b.courseId === course).map((b) => <option key={b.id} value={b.id} disabled={b.full}>{b.label}{b.full ? ", full" : ""}</option>)}
          </select>
        </Label>
      )}
      <Label text="Your full name"><span className="relative block"><UserRound aria-hidden="true" className={icon} /><input name="name" autoComplete="name" required maxLength={120} className={cn(FIELD, "pl-14 pr-5")} /></span></Label>
      <div className="grid gap-6 sm:grid-cols-2">
        <Label text="Phone or WhatsApp">
          <span className="relative block"><Phone aria-hidden="true" className={icon} />
            <input ref={phoneBox} name="phone" type="tel" inputMode="numeric" autoComplete="tel" required value={phone} placeholder="03001234567" maxLength={11} aria-invalid={phoneError ? true : undefined} aria-describedby={phoneError ? "phone-error" : undefined}
              onChange={(e) => { const digits = e.target.value.replace(/\D/g, "").slice(0, 11); setPhone(digits); if (phoneError && !phoneProblem(digits)) setPhoneError(null); }}
              onBlur={(e) => e.target.value && setPhoneError(phoneProblem(e.target.value))} className={cn(FIELD, "pl-14 pr-5 tabular-nums")} />
          </span>
          {phoneError && <span id="phone-error" role="alert" className="mt-2 block text-lg text-rose-700">{phoneError}</span>}
        </Label>
        <Label text="Email"><span className="relative block"><Mail aria-hidden="true" className={icon} /><input name="email" type="email" autoComplete="email" required maxLength={254} className={cn(FIELD, "pl-14 pr-5")} /></span></Label>
      </div>
      <Label text="Any question?" optional><textarea name="message" maxLength={3000} rows={3} className={cn(FIELD, "px-5 py-4")} /></Label>
      <button type="submit" disabled={pending} className="inline-flex min-h-16 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-gradient-to-b from-brand-500 to-brand-700 px-8 text-xl font-semibold text-white shadow-[0_22px_40px_-18px_rgb(10_73_189/0.95)] transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.99] disabled:cursor-wait">
        {pending ? <><Loader2 aria-hidden="true" className="h-6 w-6 animate-spin" /> Sending</> : "Send on WhatsApp"}
      </button>
    </form>
  );
}
