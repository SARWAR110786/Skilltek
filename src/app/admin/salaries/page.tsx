import { requireUser } from "@/lib/guard";
import Link from "next/link";
import { connection } from "next/server";
import { AddPanel } from "@/components/add-panel";
import { AskButton } from "@/components/ask";
import { FinanceTabs } from "@/components/finance-tabs";
import { PaidBadge, SalaryLines } from "@/components/salary-parts";
import { Alert, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select, StatCard } from "@/components/ui";
import { MONTHS } from "@/lib/challan";
import { PAYMENT_METHODS, financeYears, readMonth, readYear } from "@/lib/finance";
import { salariesOf } from "@/lib/salary";
import { dateInputValue, formatCurrency, formatDate } from "@/lib/utils";
import { approveMonth, paySalary, saveHand } from "./actions";

const ERRORS: Record<string, string> = {
  amount: "Write amounts as numbers, like 5000. Leave a box empty for nothing.",
  pay: "Write how much was paid now. It cannot be more than what is left.",
  locked: "The salaries of this month are approved, so they cannot change. Write a correction in the next month.",
  future: "This month has not started yet.",
  minus: "One person would get less than zero. Make the advance or the deduction smaller, and move the rest to the next month.",
  changed: "The numbers changed in the meantime. Please look at the list again.",
};

type Search = Partial<Record<"year" | "month" | "edit" | "pay" | "error" | "saved" | "approved" | "paid", string>>;

export default async function SalariesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireUser("ADMIN", "money");
  await connection();
  const sp = await searchParams;
  const today = dateInputValue();
  const year = readYear(sp.year), month = readMonth(sp.month) ?? Number(today.slice(5, 7));
  const m = await salariesOf(year, month);
  const here = `/admin/salaries?year=${year}&month=${month}`;
  const error = sp.error ? ERRORS[sp.error] : undefined;
  const total = m.rows.reduce((n, r) => n + r.net, 0), paid = m.rows.reduce((n, r) => n + r.paid, 0);
  const editing = !m.approvedAt ? m.rows.find((r) => r.staffId === sp.edit) : undefined;
  const paying = m.approvedAt ? m.rows.find((r) => r.id === sp.pay) : undefined;
  const running = m.key === today.slice(0, 7), future = m.key > today.slice(0, 7);

  return (
    <div>
      <FinanceTabs active="salaries" />
      <PageHeader
        title="Salaries"
        subtitle={m.approvedAt ? `${m.label}, approved on ${formatDate(m.approvedAt)}${m.approvedBy ? ` by ${m.approvedBy}` : ""}` : `${m.label}, not approved yet`}
        action={<a href={`/api/export/salaries?year=${year}`} className="btn-row">Export CSV</a>}
      />
      {error && !editing && !paying && <Alert tone="error">{error}</Alert>}
      {sp.saved && <Alert tone="success">Saved.</Alert>}
      {sp.approved && <Alert tone="success">Approved. The total is now in the expenses of {m.label}.</Alert>}
      {sp.paid && <Alert tone="success">Payment saved.</Alert>}
      {m.byHand > 0 && <Alert tone="info"><span>{formatCurrency(m.byHand)} for salaries was already written by hand in the <Link href={`/admin/expenses?year=${year}&month=${month}&category=Salaries`} className="underline underline-offset-4">expenses of this month</Link>. Delete it if it is for the same people, so it is not counted twice.</span></Alert>}
      {m.noPay.length > 0 && !future && <Alert tone="info"><span>No pay is set for {m.noPay.slice(0, 4).join(", ")}{m.noPay.length > 4 && ` and ${m.noPay.length - 4} more`}. <Link href="/admin/salaries/people" className="underline underline-offset-4">Set it here</Link>.</span></Alert>}

      <div className="mb-5 grid grid-cols-2 lg:grid-cols-4">
        <StatCard label="To pay" value={formatCurrency(total)} hint={m.label} />
        <StatCard label="People" value={m.rows.length} />
        <StatCard label="Paid" value={formatCurrency(paid)} />
        <StatCard label="Left" value={formatCurrency(Math.max(0, total - paid))} />
      </div>

      <Card>
        <CardHeader
          title={`Salaries, ${m.label}`}
          action={
            <form method="get" className="flex flex-wrap items-center gap-2">
              <Select aria-label="Month" name="month" defaultValue={String(month)} className="!w-auto">{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</Select>
              <Select aria-label="Year" name="year" defaultValue={String(year)} className="!w-auto">{financeYears(year).map((y) => <option key={y} value={y}>{y}</option>)}</Select>
              <Button type="submit" size="sm" variant="secondary">Show</Button>
            </form>
          }
        />
        {m.rows.length === 0 ? (
          <div className="p-5"><EmptyState title="Nobody to pay yet" description="Open People and pay, and write how each person is paid." /></div>
        ) : (
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {m.rows.map((r) => (
              <li key={r.staffId} className="grid gap-x-8 gap-y-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(8rem,auto)_minmax(11rem,auto)]">
                <div><p className="text-lg font-semibold text-slate-900">{r.name}</p>{r.job && <p className="text-slate-600">{r.job}</p>}</div>
                <SalaryLines lines={r.lines} hand={r.hand} note={r.note} />
                <div className="lg:text-right"><p className="text-xl font-semibold tabular-nums text-slate-900">{formatCurrency(r.net)}</p>{m.approvedAt && <PaidBadge net={r.net} paid={r.paid} />}</div>
                <div className="flex flex-wrap items-start gap-2 lg:justify-end">
                  {!m.approvedAt ? <Link href={`${here}&edit=${r.staffId}`} scroll={false} className="btn-row" aria-label={`Bonus, advance or deduction for ${r.name}`}>Add or deduct</Link> : (
                    <>
                      {r.paid < r.net - 0.5 && <Link href={`${here}&pay=${r.id}`} scroll={false} className="btn-row" aria-label={`Pay ${r.name}`}>Pay</Link>}
                      <a href={`/api/salary/${r.id}/pdf`} target="_blank" rel="noreferrer" className="btn-row" aria-label={`Salary slip of ${r.name}`}>Slip</a>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {!m.approvedAt && m.rows.length > 0 && !future && (
          <form action={approveMonth} className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-5 py-4">
            <input type="hidden" name="year" value={year} /><input type="hidden" name="month" value={month} /><input type="hidden" name="seen" value={total} />
            <p className="text-lg text-slate-700">{running ? "This month is still running. New fees change the list until you approve." : "Check the list, then approve it."}</p>
            <AskButton ask={`Approve ${formatCurrency(total)} for ${m.label}?`} yes="Yes, approve" note={`${running ? "The month has not ended. Fees that come later this month will not count. " : ""}After this the salaries cannot change, and the total goes to the expenses.`}>Approve all</AskButton>
          </form>
        )}
      </Card>

      {editing && (
        <AddPanel key={editing.staffId} title={editing.name} subtitle={m.label} back={here} notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={saveHand} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="staffId" value={editing.staffId} /><input type="hidden" name="year" value={year} /><input type="hidden" name="month" value={month} />
            <Field label="Bonus" hint="Added to the salary"><Input name="bonus" type="number" min={0} step="any" defaultValue={editing.hand.bonus || ""} /></Field>
            <Field label="Deduction" hint="Taken off the salary"><Input name="deduction" type="number" min={0} step="any" defaultValue={editing.hand.deduction || ""} /></Field>
            <Field label="Advance" hint="Money already given for this month. Do not write it in the expenses too."><Input name="advance" type="number" min={0} step="any" defaultValue={editing.hand.advance || ""} /></Field>
            <Field label="Note" hint="It is shown on the salary slip"><Input name="note" maxLength={200} defaultValue={editing.note ?? ""} /></Field>
            <div className="form-end"><AskButton ask="Save this?" yes="Yes, save" review>Save</AskButton></div>
          </form>
        </AddPanel>
      )}
      {paying && (
        <AddPanel key={paying.id} title={`Pay ${paying.name}`} subtitle={`${m.label}, ${formatCurrency(paying.net - paying.paid)} left`} back={here} notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={paySalary} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={paying.id ?? ""} />
            <Field label="Amount paid now" hint="Write less if you pay only a part" required><Input name="amount" type="number" min={1} max={paying.net - paying.paid} step="any" required defaultValue={paying.net - paying.paid} /></Field>
            <Field label="Paid by"><Select name="method" defaultValue="Cash">{PAYMENT_METHODS.map((x) => <option key={x}>{x}</option>)}</Select></Field>
            <div className="form-end"><AskButton ask="Save this payment?" yes="Yes, save" review>Save payment</AskButton></div>
          </form>
        </AddPanel>
      )}
    </div>
  );
}
