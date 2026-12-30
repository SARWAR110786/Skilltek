"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { AskButton } from "@/components/ask";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { ACADEMY_DOST_URL } from "@/lib/institute";
import type { Plan } from "@/lib/academy-dost";
import { addPayment, cancelPlan, createInstitute, deletePayment, keepPlan, resetAdminPassword, setInstituteStatus, updateInstitute, upgradePlan, type FormState, type LoginMade } from "./actions";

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

type Values = { id: string; name: string; code: string; city: string | null; phone: string | null; planId: string | null; trial: string; codeLocked: boolean; slug?: string; addressLive?: boolean };

const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;

function InstituteFields({ values, year, plans }: { values?: Values; year: string; plans: Plan[] }) {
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
      <Field label="Plan" required>
        <Select name="planId" required defaultValue={values?.planId ?? ""}>
          <option value="" disabled>Choose a plan</option>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.maxStudents ? `up to ${p.maxStudents} students` : "no student limit"}{p.monthlyPrice ? `, ${rs(p.monthlyPrice)} a month` : ""}</option>)}
        </Select>
      </Field>
    </>
  );
}

export function NewInstituteForm({ year, plans }: { year: string; plans: Plan[] }) {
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
      <InstituteFields key={state.error ? JSON.stringify(state) + was("name") : "new"} year={year} plans={plans} values={form ? { id: "", name: was("name"), code: was("code"), city: was("city"), phone: was("phone"), planId: was("planId") || null, trial: "", codeLocked: false } : undefined} />
      <h2 className="col-span-full mt-2 border-t border-slate-200 pt-4 text-lg font-semibold text-slate-900">First admin login</h2>
      <Field label="Admin's name" required><Input name="adminName" required minLength={2} maxLength={80} autoComplete="off" defaultValue={was("adminName")} /></Field>
      <Field label="Admin's email" required hint="They sign in with this email. The password is made for you."><Input name="email" type="email" required autoComplete="off" defaultValue={was("email")} /></Field>
      <div className="col-span-full"><Button type="submit" disabled={busy}>Add institute</Button></div>
    </form>
  );
}

export function EditInstituteForm({ values, year, plans }: { values: Values; year: string; plans: Plan[] }) {
  const [state, action, busy] = useActionState<FormState, FormData>(updateInstitute, {});
  return (
    <form action={action} className="grid gap-4 p-5 md:grid-cols-2">
      <Problem text={state.error} />
      <Done text={state.done} />
      <input type="hidden" name="id" value={values.id} />
      <InstituteFields values={values} year={year} plans={plans} />
      <Field label="Trial ends on"><Input name="trialEndsAt" type="date" defaultValue={values.trial} /></Field>
      <Field label="Web address" required hint="Only the name before .theskilltek.com. If you change it, old links stop working.">
        <Input name="slug" required minLength={3} maxLength={40} pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]" title="Small letters, numbers and -" autoCapitalize="none" spellCheck={false} defaultValue={values.slug} />
      </Field>
      <Field label="Is the address connected?" hint={`Connect ${values.slug}.theskilltek.com to Academy Dost in Hostinger first. Until then the website works on an Academy Dost link.`}>
        <Select name="addressLive" defaultValue={values.addressLive ? "yes" : "no"}><option value="no">Not yet</option><option value="yes">Yes, it is connected</option></Select>
      </Field>
      <div className="col-span-full"><Button type="submit" disabled={busy}>Save changes</Button></div>
    </form>
  );
}

/** One month or one year fills in the price and the last day. Both can still be changed. */
export function PaymentForm({ id, from, monthEnd, yearEnd, price }: { id: string; from: string; monthEnd: string; yearEnd: string; price: number | null }) {
  const [state, action, busy] = useActionState<FormState, FormData>(addPayment, {});
  const [year, setYear] = useState(false);
  return (
    <form key={from} action={action} className="grid items-start gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
      <Problem text={state.error} />
      <Done text={state.done} />
      <input type="hidden" name="id" value={id} />
      <Field label="They paid for"><Select value={year ? "year" : "month"} onChange={(e) => setYear(e.target.value === "year")}><option value="month">One month</option><option value="year">One year</option></Select></Field>
      <Field label="Amount (Rs)"><Input key={`a${year}${price}`} name="amount" type="number" inputMode="numeric" min={1} required defaultValue={price ? price * (year ? 10 : 1) : ""} /></Field>
      <Field label="From"><Input name="from" type="date" required defaultValue={from} /></Field>
      <Field label="Until"><Input key={`t${year}`} name="to" type="date" required defaultValue={year ? yearEnd : monthEnd} /></Field>
      <Field label="How"><Input name="method" maxLength={40} placeholder="e.g. JazzCash" /></Field>
      <div className="col-span-full"><Button type="submit" disabled={busy}>Save payment</Button></div>
    </form>
  );
}

export function UpgradeButton({ id, name, plan }: { id: string; name: string; plan: { id: string; name: string; price: number } }) {
  const [state, action] = useActionState<FormState, FormData>(upgradePlan, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="planId" value={plan.id} />
      <AskButton variant="secondary" ask={`Did ${name} pay ${rs(plan.price)}?`} yes="Yes, upgrade" note={`This is the difference to the ${plan.name} plan for the days that are left. It is saved as a payment.`}>Upgrade to {plan.name}, {rs(plan.price)}</AskButton>
      {state.error && <p role="alert" className="mt-2 text-rose-700">{state.error}</p>}
    </form>
  );
}

export function CancelButton({ id, name, until, refund }: { id: string; name: string; until: string; refund: number }) {
  const [state, action] = useActionState<FormState, FormData>(cancelPlan, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <AskButton variant="secondary" ask={`Cancel the plan of ${name}?`} yes="Yes, cancel" note={`Everything works until ${until}. Then they can view and download only. ${refund > 0 ? `Pay back ${rs(refund)}.` : "Nothing to pay back."} No data is deleted.`}>Cancel the plan</AskButton>
      {state.error && <p role="alert" className="mt-2 text-rose-700">{state.error}</p>}
    </form>
  );
}

export function KeepButton({ id }: { id: string }) {
  const [state, action, busy] = useActionState<FormState, FormData>(keepPlan, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" variant="secondary" disabled={busy}>Keep the plan</Button>
      {state.error && <p role="alert" className="mt-2 text-rose-700">{state.error}</p>}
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
      <MoreMenu compact title={`More for the payment of ${amount}`}><ConfirmDelete action={action} triggerClassName="danger" message={`Delete this payment of ${amount}? Use this only for a mistake.`} fields={<input type="hidden" name="id" value={id} />}><Trash2 aria-hidden="true" /> Delete payment</ConfirmDelete></MoreMenu>
      {state.error && <p role="alert" className="mt-2 text-rose-700">{state.error}</p>}
    </>
  );
}
