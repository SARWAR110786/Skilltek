import { requireUser } from "@/lib/guard";
import Link from "next/link";
import { connection } from "next/server";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { AddPanel } from "@/components/add-panel";
import { AskButton } from "@/components/ask";
import { FinanceTabs } from "@/components/finance-tabs";
import { PaidBadge, SalaryLines } from "@/components/salary-parts";
import { Alert, Button, Card, CardHeader, EmptyState, Field, HeaderActions, Input, PageHeader, Select, StatCard, Table, Toolbar } from "@/components/ui";
import { FilterForm } from "@/components/filter-form";
import { MONTHS } from "@/lib/challan";
import { PAYMENT_METHODS, financeYears, readMonth, readYear } from "@/lib/finance";
import { payWords, salariesOf, type Pay } from "@/lib/salary";
import { prisma } from "@/lib/prisma";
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
  // Pay pressed before the month is approved: the amounts must be fixed first, so the panel asks to approve and then opens the payment.
  const approving = !m.approvedAt ? m.rows.find((r) => r.staffId === sp.pay) : undefined;
  const setups = new Map((await prisma.staff.findMany({ select: { id: true, payFixed: true, payPercent: true, payPerStudent: true, payProfit: true, countAllStudents: true } })).map((x) => [x.id, payWords(x as Pay)]));
  const report = `/api/export/salary-report?year=${year}&month=${month}`;
  const running = m.key === today.slice(0, 7), future = m.key > today.slice(0, 7);

  return (
    <div>
      <FinanceTabs active="salaries" />
      <PageHeader
        title="Salaries"
        subtitle={m.approvedAt ? `${m.label}, approved on ${formatDate(m.approvedAt)}${m.approvedBy ? ` by ${m.approvedBy}` : ""}` : `${m.label}, not approved yet`}
        action={<HeaderActions>{m.rows.length > 0 && <a href={`${report}&format=pdf`} target="_blank" rel="noreferrer" className="btn-row"><FileDown className="h-4 w-4" aria-hidden="true" /> Download report (PDF)</a>}<a href={`/api/export/salaries?year=${year}`} className="btn-row"><FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> Download CSV</a></HeaderActions>}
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
        />
        <Toolbar>
          <FilterForm className="contents">
            <Select aria-label="Month" name="month" defaultValue={String(month)}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</Select>
            <Select aria-label="Year" name="year" defaultValue={String(year)}>{financeYears(year).map((y) => <option key={y} value={y}>{y}</option>)}</Select>
          </FilterForm>
        </Toolbar>
        {m.rows.length === 0 ? (
          <div className="p-5"><EmptyState title="Nobody to pay yet" description="Open People and pay, and write how each person is paid." /></div>
        ) : (
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {m.rows.map((r) => (
              <li key={r.staffId} className="grid gap-x-8 gap-y-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(8rem,auto)_minmax(11rem,auto)]">
                <div><p className="text-lg font-semibold text-slate-900">{r.name}</p>{r.job && <p className="text-slate-600">{r.job}</p>}</div>
                <SalaryLines lines={r.lines} hand={r.hand} note={r.note} />
                <div className="lg:text-right"><p className="text-xl font-semibold tabular-nums text-slate-900">{formatCurrency(r.net)}</p><PaidBadge net={r.net} paid={r.paid} />{r.paidAt && r.paid > 0 && <p className="mt-1 text-sm text-slate-500">Last paid {formatDate(r.paidAt)}</p>}</div>
                <div className="row-actions lg:justify-end">
                  {!m.approvedAt ? (
                    <>
                      {!future && r.net > 0 && <Link href={`${here}&pay=${r.staffId}`} scroll={false} className="btn-row" aria-label={`Pay ${r.name}`}>Pay</Link>}
                      <Link href={`${here}&edit=${r.staffId}`} scroll={false} className="btn-row" aria-label={`Bonus, advance or deduction for ${r.name}`}>Add or deduct</Link>
                    </>
                  ) : (
                    <>
                      {r.paid < r.net - 0.5 && <Link href={`${here}&pay=${r.id}`} scroll={false} className="btn-row" aria-label={`Pay ${r.name}`}>Pay</Link>}
                      <a href={`/api/salary/${r.id}/pdf`} target="_blank" rel="noreferrer" className="btn-row" aria-label={`Salary slip of ${r.name}`}>Salary slip</a>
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

      {m.rows.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Salary summary" subtitle={`How each salary is set, and what is paid and left for ${m.label}`} />
          <Table head={["Name", "How pay is set", "Salary", "Paid", "Left", "Status"]}>
            {m.rows.map((r) => (
              <tr key={r.staffId}>
                <td className="px-4 py-3"><p className="font-semibold text-slate-900">{r.name}</p>{r.job && <p className="text-sm text-slate-500">{r.job}</p>}</td>
                <td className="px-4 py-3 text-slate-700">{setups.get(r.staffId) || "Not set"}{(r.hand.bonus > 0 || r.hand.deduction > 0 || r.hand.advance > 0) && <span className="block text-sm text-slate-500">{[r.hand.bonus > 0 && `Bonus ${formatCurrency(r.hand.bonus)}`, r.hand.deduction > 0 && `Deduction ${formatCurrency(r.hand.deduction)}`, r.hand.advance > 0 && `Advance ${formatCurrency(r.hand.advance)}`].filter(Boolean).join(", ")}</span>}</td>
                <td className="px-4 py-3 whitespace-nowrap font-semibold tabular-nums text-slate-900">{formatCurrency(r.net)}</td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatCurrency(r.paid)}</td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatCurrency(Math.max(0, r.net - r.paid))}</td>
                <td className="px-4 py-3"><PaidBadge net={r.net} paid={r.paid} /></td>
              </tr>
            ))}
            <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-900">
              <td className="px-4 py-3">Total</td><td className="px-4 py-3 text-slate-600">{m.rows.length} {m.rows.length === 1 ? "person" : "people"}</td>
              <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatCurrency(total)}</td><td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatCurrency(paid)}</td>
              <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatCurrency(Math.max(0, total - paid))}</td><td className="px-4 py-3" />
            </tr>
          </Table>
        </Card>
      )}

      {approving && (
        <AddPanel key={`a-${approving.staffId}`} title={`Pay ${approving.name}`} subtitle={`${m.label}, ${formatCurrency(approving.net)}`} back={here}>
          <div className="space-y-4">
            <p className="text-lg text-slate-700">Before paying, approve the salaries of {m.label}. Approving fixes the amount of every person, so it cannot change after you pay. The total then goes to the expenses.</p>
            <p className="text-slate-600">After you approve, the payment for {approving.name} opens at once.</p>
            <form action={approveMonth} className="form-end">
              <input type="hidden" name="year" value={year} /><input type="hidden" name="month" value={month} /><input type="hidden" name="seen" value={total} /><input type="hidden" name="payFor" value={approving.staffId} />
              <AskButton ask={`Approve ${formatCurrency(total)} for ${m.label}?`} yes="Yes, approve" note={`${running ? "The month has not ended. Fees that come later this month will not count. " : ""}After this the salaries cannot change, and the total goes to the expenses.`}>Approve and pay</AskButton>
            </form>
          </div>
        </AddPanel>
      )}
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
