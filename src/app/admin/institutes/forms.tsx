"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { AskButton } from "@/components/ask";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ACADEMY_DOST_URL } from "@/lib/institute";
import { addPayment, createInstitute, deletePayment, resetAdminPassword, setInstituteStatus, updateInstitute, type FormState, type LoginMade } from "./actions";

const Problem = ({ text }: { text?: string }) => (text ? <div role="alert" className="col-span-full"><Alert tone="error">{text}</Alert></div> : null);
const Done = ({ text }: { text?: string }) => (text ? <div role="status" className="col-span-full"><Alert tone="success">{text}</Alert></div> : null);

/** The new login, shown once. The password is saved scrambled, so nobody can read it later. */
function LoginCard({ login, children }: { login: NonNullable<LoginMade["login"]>; children?: ReactNode }) {
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const message = `Assalam o alaikum. The Academy Dost portal of ${login.institute} is ready.\n\nLogin: ${ACADEMY_DOST_URL}/login\nEmail: ${login.email}\nPassword: ${login.password}\n\nPlease change the password in Settings after the first login.`;
  const wa = login.phone ? `https://wa.me/92${login.phone.replace(/\D/g, "").replace(/^(92|0)/, "")}` : null;
  return (
    <div role="status" className="grid gap-4 p-5">
      <p className="text-slate-600">Send this to the institute now. The password is shown only once.</p>
      <dl className="divide-y divide-slate-200 border-y border-slate-200">
        {[["Email", login.email], ["Password", login.password]].map(([k, v]) => (
          <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 py-3"><dt className="text-slate-500">{k}</dt><dd className="break-all text-lg font-semibold text-slate-900">{v}</dd></div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => navigator.clipboard.writeText(message).then(() => setCopied("yes"), () => setCopied("no"))}>{copied === "yes" ? "Copied" : "Copy the message"}</Button>
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-row min-h-11 px-4">Open their WhatsApp</a>}
        {children}
      </div>
      {copied === "no" && <textarea readOnly rows={7} value={message} aria-label="Message to copy" className="w-full rounded-lg border border-slate-300 p-3" />}
    </div>
  );
}

/** City Academy → CA, Bright Future School → BFS, Roshni → ROS */
function codeFrom(name: string): string {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, "").split(" ").filter((w) => w && !["OF", "AND", "THE", "FOR"].includes(w));
  return words.length > 1 ? words.map((w) => w[0]).join("").slice(0, 4) : (words[0] ?? "").slice(0, 3);
}

type Values = { id: string; name: string; code: string; city: string | null; phone: string | null; studentLimit: number | null; trial: string; codeLocked: boolean };

function InstituteFields({ values, year }: { values?: Values; year: string }) {
  const [name, setName] = useState(values?.name ?? "");
  const [typed, setTyped] = useState<string | null>(values?.code ?? null);
  const code = typed ?? codeFrom(name);
  return (
    <>
      <Field label="Institute name" required><Input name="name" required minLength={3} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. City Academy" /></Field>
      <Field label="Roll number code" required hint={values?.codeLocked ? "Locked, because students already have this code." : code.length > 1 ? `Roll numbers will look like ${code}-${year}-001-01. It locks after the first student.` : "2 to 4 letters. It locks after the first student."}>
        <Input name="code" required minLength={2} maxLength={4} pattern="[A-Za-z]{2,4}" title="2 to 4 letters" autoComplete="off" readOnly={values?.codeLocked} className={values?.codeLocked ? "bg-slate-100" : ""} value={code} onChange={(e) => setTyped(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} />
      </Field>
      <Field label="City"><Input name="city" maxLength={60} defaultValue={values?.city ?? ""} /></Field>
      <Field label="Phone or WhatsApp"><Input name="phone" type="tel" inputMode="tel" maxLength={20} defaultValue={values?.phone ?? ""} placeholder="0300-1234567" /></Field>
      <Field label="Student limit" hint="The size they pay for. Leave it empty for no limit."><Input name="studentLimit" type="number" inputMode="numeric" min={1} max={999999} defaultValue={values?.studentLimit ?? ""} placeholder="e.g. 200" /></Field>
    </>
  );
}

export function NewInstituteForm({ year }: { year: string }) {
  const [state, action, busy] = useActionState<LoginMade, FormData>(createInstitute, {});
  const [form, setForm] = useState<FormData | null>(null);
  if (state.login) {
    return (
      <LoginCard login={state.login}>
        <Link href={`/admin/institutes/${state.login.id}`} className="btn-row min-h-11 px-4">Open {state.login.institute}</Link>
      </LoginCard>
    );
  }
  const was = (k: string) => String(form?.get(k) ?? "");
  return (
    <form action={(f) => { setForm(f); action(f); }} className="grid gap-4 p-5 md:grid-cols-2">
      <Problem text={state.error} />
      <InstituteFields key={state.error ? JSON.stringify(state) + was("name") : "new"} year={year} values={form ? { id: "", name: was("name"), code: was("code"), city: was("city"), phone: was("phone"), studentLimit: Number(was("studentLimit")) || null, trial: "", codeLocked: false } : undefined} />
      <h2 className="col-span-full mt-2 border-t border-slate-200 pt-4 text-lg font-semibold text-slate-900">First admin login</h2>
      <Field label="Admin's name" required><Input name="adminName" required minLength={2} maxLength={80} autoComplete="off" defaultValue={was("adminName")} /></Field>
      <Field label="Admin's email" required hint="They sign in with this email. The password is made for you."><Input name="email" type="email" required autoComplete="off" defaultValue={was("email")} /></Field>
      <div className="col-span-full"><Button type="submit" disabled={busy}>Add institute</Button></div>
    </form>
  );
}

export function EditInstituteForm({ values, year }: { values: Values; year: string }) {
  const [state, action, busy] = useActionState<FormState, FormData>(updateInstitute, {});
  return (
    <form action={action} className="grid gap-4 p-5 md:grid-cols-2">
      <Problem text={state.error} />
      <Done text={state.done} />
      <input type="hidden" name="id" value={values.id} />
      <InstituteFields values={values} year={year} />
      <Field label="Trial ends on"><Input name="trialEndsAt" type="date" defaultValue={values.trial} /></Field>
      <div className="col-span-full"><Button type="submit" disabled={busy}>Save changes</Button></div>
    </form>
  );
}

export function PaymentForm({ id, from, to }: { id: string; from: string; to: string }) {
  const [state, action, busy] = useActionState<FormState, FormData>(addPayment, {});
  return (
    <form key={from} action={action} className="grid items-start gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
      <Problem text={state.error} />
      <Done text={state.done} />
      <input type="hidden" name="id" value={id} />
      <Field label="Amount (Rs)"><Input name="amount" type="number" inputMode="numeric" min={1} required /></Field>
      <Field label="Paid from"><Input name="from" type="date" required defaultValue={from} /></Field>
      <Field label="Paid until"><Input name="to" type="date" required defaultValue={to} /></Field>
      <Field label="How they paid"><Input name="method" maxLength={40} placeholder="e.g. JazzCash" /></Field>
      <div className="col-span-full"><Button type="submit" disabled={busy}>Save payment</Button></div>
    </form>
  );
}

export function ResetPassword({ id, email }: { id: string; email: string }) {
  const [state, action, busy] = useActionState<LoginMade, FormData>(resetAdminPassword, {});
  const [sure, setSure] = useState(false);
  useEffect(() => { if (state.login) setSure(false); }, [state]);
  return (
    <div>
      <Problem text={state.error} />
      {state.login ? <LoginCard login={state.login} /> : (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={id} />
          {sure ? (
            <>
              <span className="text-slate-600">The old password of {email} stops working.</span>
              <Button type="submit" size="sm" disabled={busy}>Yes, make a new one</Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => setSure(false)}>Cancel</Button>
            </>
          ) : <Button type="button" size="sm" variant="secondary" onClick={() => setSure(true)}>New password</Button>}
        </form>
      )}
    </div>
  );
}

/** Pause and start again, each after one question. */
export function PauseButton({ id, name, paused }: { id: string; name: string; paused: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(setInstituteStatus, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={paused ? "ACTIVE" : "SUSPENDED"} />
      {paused
        ? <AskButton ask={`Start ${name} again?`} yes="Yes, start" note="Everyone there can sign in again. All their data is still here.">Start again</AskButton>
        : <AskButton variant="secondary" ask={`Pause ${name}?`} yes="Yes, pause" note="Nobody there can sign in until you start it again. No data is deleted.">Pause</AskButton>}
      {state.error && <p role="alert" className="mt-2 text-rose-700">{state.error}</p>}
    </form>
  );
}

export function DeletePayment({ id, amount }: { id: string; amount: string }) {
  const [state, action] = useActionState<FormState, FormData>(deletePayment, {});
  return (
    <>
      <ConfirmDelete action={action} message={`Delete this payment of ${amount}? Use this only for a mistake.`} fields={<input type="hidden" name="id" value={id} />}><Trash2 className="h-4 w-4" /></ConfirmDelete>
      {state.error && <p role="alert" className="mt-2 text-rose-700">{state.error}</p>}
    </>
  );
}
