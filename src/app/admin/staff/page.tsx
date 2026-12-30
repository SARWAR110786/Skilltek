import { Trash2 } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { AddPanel } from "@/components/add-panel";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { Alert, Badge, Card, PageHeader, Table } from "@/components/ui";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { AREAS } from "@/lib/staff-areas";
import { removeStaffLogin } from "./actions";
import { StaffForm, type StaffRow } from "./StaffForm";

const ERRORS: Record<string, string> = {
  name: "Please write the name, 2 to 80 letters.",
  mail: "Please write a correct email address.",
  phone: "Please write the phone number like 0300 1234567, or leave it empty.",
  password: "The password must have 8 to 72 characters.",
  easy: "The password cannot be the phone number. Please choose another one.",
  areas: "Please tick at least one thing this person can open.",
  taken: "This email is already used by another login.",
};
type Search = Partial<Record<"error" | "edit" | "created" | "updated" | "deleted", string>>;

export default async function StaffPage({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  await requireUser("ADMIN");
  const sp = await searchParams, error = sp.error ? ERRORS[sp.error] : undefined;
  const users = await prisma.user.findMany({ where: { role: "ADMIN", staffLogin: { isNot: null } }, include: { staffLogin: true }, orderBy: { name: "asc" } });
  const staff: StaffRow[] = users.map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone ?? "", job: u.staffLogin!.job, areas: u.staffLogin!.areas, mayDelete: u.staffLogin!.mayDelete, active: u.status === "ACTIVE" }));
  const edit = staff.find((s) => s.id === sp.edit), notice = error && <Alert tone="error">{error}</Alert>;
  return (
    <div>
      <PageHeader title="Staff logins" subtitle="Each person gets their own login and opens only what you allow" action={<AddPanel title="Add a staff login" subtitle="For office people. Teachers get their login in Teachers" label="Add staff login" id="add" open={Boolean(error) && !edit} notice={!edit && notice}><StaffForm /></AddPanel>} />
      {sp.created && <Alert tone="success">Staff login added. Give the person the email and the password.</Alert>}
      {sp.updated && <Alert tone="success">Saved. The change works at once.</Alert>}
      {sp.deleted && <Alert tone="success">Staff login deleted. This person cannot sign in any more.</Alert>}
      {edit && <AddPanel key={edit.id} title={`Change ${edit.name}`} back="/admin/staff" notice={notice}><StaffForm staff={edit} /></AddPanel>}
      <Card>
        <Table head={["Person", "Can open", "Login", "Actions"]}>
          {staff.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="px-4 py-3"><p className="font-medium text-slate-900">{s.name}{s.job && `, ${s.job}`}</p><p className="break-all text-sm text-slate-500">{s.email}</p></td>
              <td className="max-w-md px-4 py-3">{AREAS.filter((a) => s.areas.includes(a.key)).map((a) => a.name).join(", ")}{s.mayDelete && <p className="text-sm text-slate-500">Can also delete</p>}</td>
              <td className="px-4 py-3"><Badge tone={s.active ? "green" : "gray"}>{s.active ? "On" : "Off"}</Badge></td>
              <td className="px-4 py-3"><div className="row-actions"><Link href={`/admin/staff?edit=${s.id}`} className="btn-row" aria-label={`Edit ${s.name}`}>Edit</Link><MoreMenu compact title={`More for ${s.name}`}><ConfirmDelete action={removeStaffLogin} triggerClassName="danger" message={`Delete the login of ${s.name}? The work this person did stays.`} fields={<input type="hidden" name="id" value={s.id} />}><Trash2 aria-hidden="true" /> Delete login</ConfirmDelete></MoreMenu></div></td>
            </tr>
          ))}
          {!staff.length && <tr><td colSpan={4} className="px-4 py-12 text-center text-slate-600">No staff logins yet. Only you can open the office.</td></tr>}
        </Table>
      </Card>
    </div>
  );
}
