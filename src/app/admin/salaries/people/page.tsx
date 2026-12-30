import { requireUser } from "@/lib/guard";
import { ImportPanel } from "@/components/import-panel";
import Link from "next/link";
import { connection } from "next/server";
import { AddPanel } from "@/components/add-panel";
import { AskButton } from "@/components/ask";
import { FinanceTabs } from "@/components/finance-tabs";
import { Alert, Badge, Card, CardHeader, Field, HeaderActions, Input, PageHeader, Select, Table } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { payWords } from "@/lib/salary";
import { dateInputValue, formatDate } from "@/lib/utils";
import { saveStaff } from "../actions";

const ERRORS: Record<string, string> = {
  name: "Write the name.",
  phone: "Write a valid phone number, like 0300-1234567.",
  date: "Choose a valid joining date.",
  amount: "Write amounts as numbers. A percentage is between 0 and 100.",
};

type Person = { id: string; teacherId: string | null; name: string; job: string; phone: string | null; joined: string; active: boolean; payFixed: number | null; payPercent: number | null; payPerStudent: number | null; payProfit: number | null; countAllStudents: boolean };

function Fields({ p, teacher }: { p?: Person; teacher: boolean }) {
  return (
    <>
      {p && p.id && <input type="hidden" name="id" value={p.id} />}
      {p?.teacherId && !p.id && <input type="hidden" name="teacherId" value={p.teacherId} />}
      {!teacher && <Field label="Name" required><Input name="name" required minLength={2} maxLength={80} defaultValue={p?.name} /></Field>}
      <Field label="Job"><Input name="job" maxLength={60} defaultValue={p?.job} placeholder={teacher ? "Teacher" : "e.g. Accountant"} /></Field>
      {!teacher && <Field label="Phone"><Input name="phone" type="tel" maxLength={20} defaultValue={p?.phone ?? ""} placeholder="0300-1234567" /></Field>}
      <Field label="Joining date" hint="It is used in letters"><Input name="joiningDate" type="date" defaultValue={p?.joined} /></Field>
      <p className="col-span-full mt-2 border-t border-slate-200 pt-4 text-lg font-semibold text-slate-900">How they are paid<span className="block text-base font-normal text-slate-600">Fill in one, or two together. Leave the others empty.</span></p>
      <Field label="Full salary (Rs)" hint="The same every month"><Input name="payFixed" type="number" min={0} step="any" defaultValue={p?.payFixed ?? ""} placeholder="e.g. 30000" /></Field>
      {teacher && <Field label="Percentage (%)" hint="Of the fees received from their own batches"><Input name="payPercent" type="number" min={0} max={100} step="any" defaultValue={p?.payPercent ?? ""} placeholder="e.g. 40" /></Field>}
      {teacher && <Field label="Per student (Rs)" hint="For each student of their own batches"><Input name="payPerStudent" type="number" min={0} step="any" defaultValue={p?.payPerStudent ?? ""} placeholder="e.g. 1000" /></Field>}
      {teacher && <Field label="Which students count"><Select name="countAllStudents" defaultValue={p?.countAllStudents ? "yes" : "no"}><option value="no">Only who paid this month</option><option value="yes">All active students</option></Select></Field>}
      <Field label="Profit share (%)" hint="Of what is left after expenses and all other salaries"><Input name="payProfit" type="number" min={0} max={100} step="any" defaultValue={p?.payProfit ?? ""} placeholder="e.g. 10" /></Field>
      {p?.id && <Field label="Status"><Select name="active" defaultValue={p.active ? "yes" : "no"}><option value="yes">Works here</option><option value="no">Has left</option></Select></Field>}
    </>
  );
}

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Partial<Record<"edit" | "teacher" | "error" | "saved", string>>> }) {
  await requireUser("ADMIN", "money");
  await connection();
  const sp = await searchParams;
  const [staff, teachers] = await Promise.all([
    prisma.staff.findMany({ include: { teacher: { select: { joiningDate: true, user: { select: { name: true } } } } } }),
    prisma.teacher.findMany({ where: { staff: null }, select: { id: true, joiningDate: true, user: { select: { name: true } } } }),
  ]);
  const day = (d?: Date | null) => (d ? dateInputValue(d) : "");
  const people: Person[] = [
    ...staff.map(({ teacher, ...s }) => ({ ...s, name: teacher?.user.name ?? s.name, joined: day(s.joiningDate ?? teacher?.joiningDate) })),
    ...teachers.map((t) => ({ id: "", teacherId: t.id, name: t.user.name, job: "", phone: null, joined: day(t.joiningDate), active: true, payFixed: null, payPercent: null, payPerStudent: null, payProfit: null, countAllStudents: false })),
  ].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  const editing = people.find((p) => (sp.edit && p.id === sp.edit) || (sp.teacher && p.teacherId === sp.teacher));
  const error = sp.error ? ERRORS[sp.error] : undefined;

  return (
    <div>
      <FinanceTabs active="people" />
      <PageHeader
        title="People and pay"
        subtitle="Your teachers are here already. Add other employees, like an accountant or a guard."
        action={
          <HeaderActions primary={
          <AddPanel title="Add an employee" subtitle="They get no login. For a teacher, use Teachers." label="Add employee" id="add" open={Boolean(error && !editing)} notice={error && !editing && <Alert tone="error">{error}</Alert>}>
            <form action={saveStaff} className="grid gap-4 sm:grid-cols-2"><Fields teacher={false} /><div className="form-end"><AskButton ask="Add this employee?" yes="Yes, add" review>Add employee</AskButton></div></form>
          </AddPanel>}>
            <ImportPanel kind="employees" label="Import employees" />
          </HeaderActions>
        }
      />
      {sp.saved && <Alert tone="success">Saved.</Alert>}
      {editing && (
        <AddPanel key={editing.id || editing.teacherId} title={editing.name} subtitle="A change counts for every month that is not approved yet" back="/admin/salaries/people" notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={saveStaff} className="grid gap-4 sm:grid-cols-2"><Fields p={editing} teacher={Boolean(editing.teacherId)} /><div className="form-end"><AskButton ask="Save these changes?" yes="Yes, save" review>Save changes</AskButton></div></form>
        </AddPanel>
      )}
      <Card>
        <CardHeader title="Everybody you pay" />
        <Table head={["Name", "Joined", "How they are paid", "Status", "Actions"]}>
          {people.map((p) => (
            <tr key={p.id || p.teacherId} className="hover:bg-slate-50">
              <td className="px-4 py-3"><p className="font-medium text-slate-900">{p.name}</p><p className="text-sm text-slate-500">{p.job || (p.teacherId ? "Teacher" : "")}</p></td>
              <td className="px-4 py-3">{p.joined ? formatDate(p.joined) : <span className="text-slate-500">Not set</span>}</td>
              <td className="px-4 py-3">{payWords(p) || <span className="text-slate-500">Not set yet</span>}</td>
              <td className="px-4 py-3"><Badge tone={p.active ? "green" : "gray"}>{p.active ? "Works here" : "Has left"}</Badge></td>
              <td className="px-4 py-3"><Link href={`/admin/salaries/people?${p.id ? `edit=${p.id}` : `teacher=${p.teacherId}`}`} className="btn-row" aria-label={`Set the pay of ${p.name}`}>{payWords(p) ? "Edit" : "Set the pay"}</Link></td>
            </tr>
          ))}
          {people.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Nobody yet. Press Add employee, or add a teacher first.</td></tr>}
        </Table>
      </Card>
    </div>
  );
}
