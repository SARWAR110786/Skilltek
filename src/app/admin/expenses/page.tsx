import { requireUser } from "@/lib/guard";
import { ImportPanel } from "@/components/import-panel";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { AddPanel } from "@/components/add-panel";
import { connection } from "next/server";
import { FileDown, FileSpreadsheet, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  HeaderActions,
  PageHeader,
  Select,
  StatCard,
  Table,
  Toolbar,
} from "@/components/ui";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { FilterForm } from "@/components/filter-form";
import { FinanceTabs } from "@/components/finance-tabs";
import { MONTHS } from "@/lib/challan";
import { dateInputValue, formatCurrency, formatDate } from "@/lib/utils";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  financeYears,
  monthKey,
  monthKeyOf,
  readMonth,
  readYear,
} from "@/lib/finance";
import { createExpense, deleteExpense , updateExpense } from "./actions";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{
    year?: string;
    month?: string;
    category?: string;
    added?: string;
    deleted?: string;
    changed?: string;
    edit?: string;
    error?: string;
  }>;
}) {
  await requireUser("ADMIN", "money");
  await connection();
  const sp = await searchParams;
  const today = dateInputValue();
  const year = readYear(sp.year);
  // Default to the current month; "all" shows the whole year.
  const month =
    sp.month === "all" ? null : (readMonth(sp.month) ?? Number(today.slice(5, 7)));
  const category = (EXPENSE_CATEGORIES as readonly string[]).includes(sp.category ?? "")
    ? (sp.category as string)
    : "";

  const madeBy = new Map((await prisma.salaryMonth.findMany()).map((m) => [m.expenseId, m.key]));
  const all = await prisma.expense.findMany({
    where: {
      date: {
        gte: new Date(Date.UTC(year - 1, 11, 31)),
        lt: new Date(Date.UTC(year + 1, 0, 2)),
      },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  const ofYear = all.filter((e) => monthKeyOf(e.date).startsWith(`${year}-`));
  const ofPeriod = month
    ? ofYear.filter((e) => monthKeyOf(e.date) === monthKey(year, month))
    : ofYear;
  const shown = category ? ofPeriod.filter((e) => e.category === category) : ofPeriod;

  const periodTotal = ofPeriod.reduce((s, e) => s + e.amount, 0);
  const yearTotal = ofYear.reduce((s, e) => s + e.amount, 0);
  const shownTotal = shown.reduce((s, e) => s + e.amount, 0);

  const byCategory = new Map<string, number>();
  for (const e of ofPeriod) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  const categoryRows = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
  const top = categoryRows[0];

  const periodLabel = month ? `${MONTHS[month - 1]} ${year}` : `Year ${year}`;
  const years = financeYears(year);

  const qs = new URLSearchParams();
  qs.set("year", String(year));
  qs.set("month", month ? String(month) : "all");
  if (category) qs.set("category", category);
  const back = `/admin/expenses?${qs}`;
  const exportQs = new URLSearchParams({ year: String(year), month: month ? String(month) : "all" });
  if (category) exportQs.set("category", category);

  // New expenses default to today when viewing the current month, otherwise
  // to the 1st of the month being viewed.
  const defaultDate =
    month && monthKey(year, month) !== today.slice(0, 7)
      ? `${monthKey(year, month)}-01`
      : today;

  const found = sp.edit ? await prisma.expense.findUnique({ where: { id: sp.edit } }) : null;
  const editing = found && !madeBy.has(found.id) ? found : null;
  const editBack = back;
  const editHref = (id: string) => `${back}${back.includes("?") ? "&" : "?"}edit=${id}`;
  return (
    <div>
      <FinanceTabs active="expenses" />
      <PageHeader
        title="Expenses"
        subtitle={`Money spent by the institute, ${periodLabel}`}
        action={
          <HeaderActions
            primary={
            <AddPanel title="Add an expense" label="Add expense" id="add" notice={sp.error && <Alert tone="error">Title, category, a positive amount and a date are required.</Alert>} open={Boolean(sp.error)}>
        <form action={createExpense} className="grid gap-4 sm:grid-cols-2 ">
          <input type="hidden" name="back" value={back} />
          <Field label="Title" required>
            <Input name="title" placeholder="e.g. Office rent for November" maxLength={120} required />
          </Field>
          <Field label="Category" required>
            <Select name="category" defaultValue="" required>
              <option value="">Select category</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Amount" required>
            <Input name="amount" type="number" min={1} step="any" placeholder="e.g. 25000" required />
          </Field>
          <Field label="Date" required>
            <Input name="date" type="date" defaultValue={defaultDate} required />
          </Field>
          <Field label="Paid by">
            <Select name="paymentMethod" defaultValue="Cash">
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notes">
            <Input name="notes" placeholder="Optional (receipt no, paid to, …)" maxLength={500} />
          </Field>
          <div className="form-end">
            <AskButton ask="Add this expense?" yes="Yes, add expense" review>Add expense</AskButton>
          </div>
        </form>
      </AddPanel>
            }
          >
            <a href={`/api/export/expenses?${exportQs}&format=pdf`} className="btn-row"><FileDown className="h-4 w-4" aria-hidden="true" /> Download PDF</a>
            <MoreMenu title="More expense actions">
              <a href={`/api/export/expenses?${exportQs}&format=csv`}><FileSpreadsheet aria-hidden="true" /> Download CSV (Excel)</a>
              <ImportPanel kind="expenses" label="Import expenses" />
            </MoreMenu>
          </HeaderActions>
        }
      />

      {sp.error && (
        <Alert tone="error">Title, category, a positive amount and a date are required.</Alert>
      )}
      {sp.added === "1" && <Alert tone="success">Expense added.</Alert>}
      {sp.changed && <Alert tone="success">Expense changed.</Alert>}
      {sp.deleted === "1" && <Alert tone="success">Expense deleted.</Alert>}

      <div className="mb-5 grid grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={month ? "This month" : "This year"}
          value={formatCurrency(periodTotal)}
          hint={periodLabel}
          tone="red"
        />
        <StatCard label="Entries" value={ofPeriod.length} hint={periodLabel} />
        <StatCard
          label="Biggest category"
          value={top ? top[0] : "—"}
          hint={top ? formatCurrency(top[1]) : "No expenses yet"}
          tone="amber"
        />
        <StatCard
          label={`Total ${year}`}
          value={formatCurrency(yearTotal)}
          hint="All months of the year"
          tone="gray"
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title={`Expenses, ${periodLabel}`}
            subtitle={`${shown.length} entr${shown.length === 1 ? "y" : "ies"}, ${formatCurrency(shownTotal)}`}
          />
          <Toolbar>
            <FilterForm className="contents">
                <Select aria-label="Month" name="month" defaultValue={month ? String(month) : "all"} className="!w-auto">
                  <option value="all">All months</option>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </Select>
                <Select aria-label="Year" name="year" defaultValue={String(year)} className="!w-auto">
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </Select>
                <Select aria-label="Category" name="category" defaultValue={category} className="!w-auto">
                  <option value="">All categories</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
            </FilterForm>
          </Toolbar>
          <Table head={["Date", "Expense", "Category", "Amount", "Actions"]}>
            {shown.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(e.date)}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{e.title}</p>
                  {(e.paymentMethod || e.notes) && (
                    <p className="text-sm text-slate-500">
                      {[e.paymentMethod, e.notes].filter(Boolean).join(", ")}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  {e.category}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-rose-600">
                  {formatCurrency(e.amount)}
                </td>
                <td className="px-4 py-3 text-right">
                  {madeBy.has(e.id) ? <Link href={`/admin/salaries?year=${madeBy.get(e.id)!.slice(0, 4)}&month=${Number(madeBy.get(e.id)!.slice(5))}`} className="btn-row">Open salaries</Link> : (
                  <span className="row-actions"><Link href={editHref(e.id)} scroll={false} className="btn-row" aria-label={`Edit ${e.title}`}>Edit</Link>
                  <MoreMenu compact title={`More for ${e.title}`}>
                    <ConfirmDelete
                      action={deleteExpense}
                      triggerClassName="danger"
                      message={`Delete expense "${e.title}" (${formatCurrency(e.amount)})? This cannot be undone.`}
                      fields={
                        <>
                          <input type="hidden" name="id" value={e.id} />
                          <input type="hidden" name="back" value={back} />
                        </>
                      }
                    >
                      <Trash2 aria-hidden="true" /> Delete expense
                    </ConfirmDelete>
                  </MoreMenu></span>
                  )}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">
                  No expenses recorded for {periodLabel}
                  {category ? ` in ${category}` : ""}.
                </td>
              </tr>
            )}
          </Table>
        </Card>

        <Card>
          <CardHeader title="By category" subtitle={periodLabel} />
          <div className="space-y-3 p-5">
            {categoryRows.length === 0 && (
              <p className="text-center text-base text-slate-500">Nothing to show yet.</p>
            )}
            {categoryRows.map(([name, amount]) => {
              const pct = periodTotal ? Math.round((amount / periodTotal) * 100) : 0;
              return (
                <div key={name}>
                  <div className="mb-1 flex justify-between text-base">
                    <span className="font-medium text-slate-700">{name}</span>
                    <span className="text-slate-500">
                      {formatCurrency(amount)}, {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-200">
                    <div className="h-1.5 bg-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-100 px-5 py-3 text-right">
            <Link
              href={`/admin/reports?${month ? `view=month&month=${month}` : "view=year"}&year=${year}`}
              className="text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              See monthly report
            </Link>
          </div>
        </Card>
      </div>
      {editing && (
        <AddPanel key={editing.id} title="Change expense" subtitle={editing.title} back={editBack} notice={sp.error && <Alert tone="error">Title, category, a positive amount and a date are required.</Alert>}>
          <form action={updateExpense} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={editing.id} />
            <input type="hidden" name="back" value={editBack} />
            <Field label="Title" required><Input name="title" defaultValue={editing.title} maxLength={120} required /></Field>
            <Field label="Category" required>
              <Select name="category" defaultValue={editing.category} required>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Amount" required><Input name="amount" type="number" min={1} step="any" defaultValue={editing.amount} required /></Field>
            <Field label="Date" required><Input name="date" type="date" defaultValue={dateInputValue(editing.date)} required /></Field>
            <Field label="Paid by">
              <Select name="paymentMethod" defaultValue={editing.paymentMethod ?? "Cash"}>
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </Field>
            <Field label="Notes"><Input name="notes" defaultValue={editing.notes ?? ""} maxLength={500} /></Field>
            <div className="form-end"><AskButton ask="Save the changes?" yes="Yes, save" review>Save changes</AskButton></div>
          </form>
        </AddPanel>
      )}
    </div>
  );
}
