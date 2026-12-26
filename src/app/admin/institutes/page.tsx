import { connection } from "next/server";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, StatCard, Table } from "@/components/ui";
import { academyDost, renewalLink, stateOf, type InstituteRow } from "@/lib/academy-dost";
import { requireUser } from "@/lib/guard";
import { formatDate } from "@/lib/utils";

export const instant = false;

export default async function Page() {
  await connection();
  await requireUser("ADMIN");
  const { institutes = [], error } = await academyDost<{ institutes: InstituteRow[] }>("list");
  const running = institutes.filter((i) => i.status !== "SUSPENDED");
  const needs = running.filter((i) => stateOf(i).tone === "red" || i.sub.limitState === "over").length;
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
            <StatCard label="Need your attention" value={needs} hint="Time ended or too many students" />
          </div>
          <Card>
            <CardHeader title="All institutes" subtitle="Who ends first comes first" />
            <Table head={["Institute", "Plan", "Students", "Ends on", "Status", "Actions"]} main={0} side={4}>
              {institutes.map((i) => {
                const s = stateOf(i);
                const { sub } = i;
                const remind = renewalLink(i, formatDate);
                return (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><p className="font-semibold text-slate-900">{i.name}</p><p className="text-sm text-slate-500">{[i.code, i.city].filter(Boolean).join(", ")}</p></td>
                    <td className="px-4 py-3">{sub.plan?.name ?? "-"}{sub.billing && <p className="text-sm text-slate-500">{sub.billing === "YEARLY" ? "Yearly" : "Monthly"}</p>}</td>
                    <td className="px-4 py-3 tabular-nums"><span className={sub.limitState === "over" ? "font-semibold text-rose-700" : ""}>{i.students}{sub.limit !== null && ` of ${sub.limit}`}</span>{sub.limitState !== "ok" && sub.next && <p className="text-sm text-slate-500">{sub.limitState === "over" ? "Needs" : "Soon"} {sub.next.name}</p>}</td>
                    <td className="px-4 py-3">{formatDate(sub.expiresAt)}</td>
                    <td className="px-4 py-3"><Badge tone={s.tone}>{s.text}</Badge></td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-2">{remind && <a href={remind} target="_blank" rel="noopener noreferrer" aria-label={`Remind ${i.name} on WhatsApp`} className="btn-row">Remind</a>}<Link href={`/admin/institutes/${i.id}`} aria-label={`Open ${i.name}`} className="btn-row">Open</Link></div></td>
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
