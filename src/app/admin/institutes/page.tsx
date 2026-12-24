import { Plus } from "lucide-react";
import Link from "next/link";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, StatCard, Table } from "@/components/ui";
import { academyDost, stateOf, type InstituteRow } from "@/lib/academy-dost";
import { requireUser } from "@/lib/guard";
import { formatDate } from "@/lib/utils";

export const instant = false;

export default async function Page() {
  await requireUser("ADMIN");
  const { institutes = [], error } = await academyDost<{ institutes: InstituteRow[] }>("list");
  const running = institutes.filter((i) => i.status !== "SUSPENDED");
  const needs = institutes.filter((i) => stateOf(i).tone === "red").length;
  return (
    <div>
      <PageHeader
        title="Institute access"
        subtitle="The institutes that use Academy Dost, and their logins"
        action={<Link href="/admin/institutes/new" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 font-semibold text-white transition-colors hover:bg-brand-700"><Plus className="h-4 w-4" /> Add institute</Link>}
      />
      {error ? <Alert tone="error">{error}</Alert> : institutes.length === 0 ? (
        <EmptyState title="No institutes yet" description="Press Add institute. It takes one minute, and you get the admin login to send." />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Institutes" value={institutes.length} />
            <StatCard label="On trial" value={institutes.filter((i) => i.status === "TRIAL").length} />
            <StatCard label="Active students" value={running.reduce((n, i) => n + i.students, 0)} />
            <StatCard label="Need your attention" value={needs} hint="Trial ended or payment due" />
          </div>
          <Card>
            <CardHeader title="All institutes" />
            <Table head={["Institute", "Code", "Students", "Paid until", "Status", "Actions"]} main={0} side={4}>
              {institutes.map((i) => {
                const s = stateOf(i);
                const full = i.studentLimit !== null && i.students > i.studentLimit;
                return (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><p className="font-semibold text-slate-900">{i.name}</p>{i.city && <p className="text-sm text-slate-500">{i.city}</p>}</td>
                    <td className="px-4 py-3">{i.code}</td>
                    <td className="px-4 py-3 tabular-nums"><span className={full ? "font-semibold text-rose-700" : ""}>{i.students}{i.studentLimit !== null && ` of ${i.studentLimit}`}</span></td>
                    <td className="px-4 py-3">{formatDate(i.paidUntil)}</td>
                    <td className="px-4 py-3"><Badge tone={s.tone}>{s.text}</Badge></td>
                    <td className="px-4 py-3"><Link href={`/admin/institutes/${i.id}`} aria-label={`Open ${i.name}`} className="btn-row">Open</Link></td>
                  </tr>
                );
              })}
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
