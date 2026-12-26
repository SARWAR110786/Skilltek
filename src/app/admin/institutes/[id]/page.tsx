import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Badge, Card, CardHeader, PageHeader, StatCard, Table } from "@/components/ui";
import { academyDost, renewalLink, stateOf, type InstituteFull, type Plan } from "@/lib/academy-dost";
import { requireUser } from "@/lib/guard";
import { ACADEMY_DOST_URL } from "@/lib/institute";
import { rollYear } from "@/lib/roll-number";
import { formatCurrency, formatDate } from "@/lib/utils";
import { CancelButton, DeletePayment, EditInstituteForm, KeepButton, PauseButton, PaymentForm, ResetPassword, UpgradeButton } from "../forms";

export const instant = false;

const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireUser("ADMIN");
  const { institute: i, plans = [], error } = await academyDost<{ institute: InstituteFull | null; plans: Plan[] }>("read", { id: (await params).id });
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!i) notFound();
  const paidUntil = i.payments[0]?.periodEnd ?? null;
  const state = stateOf(i);
  const { sub } = i;
  const site = i.addressLive ? `https://${i.slug}.theskilltek.com` : `${ACADEMY_DOST_URL}/i/${i.slug}`;
  const remind = renewalLink(i, formatDate);
  const paused = i.status === "SUSPENDED";
  // The next payment starts the day after the last one ended, for one month or one year.
  // Who pays during the free month still gets the whole month.
  const freeUntil = i.trialEndsAt && Date.parse(i.trialEndsAt) > Date.now() ? i.trialEndsAt : null;
  const from = paidUntil ? new Date(Date.parse(paidUntil) + 1000) : freeUntil ? new Date(Date.parse(freeUntil) + 86_400_000) : new Date();
  const after = (months: number) => {
    const [y, m, d] = day(from).split("-").map(Number);
    const end = new Date(Date.UTC(y, m - 1 + months, 1));
    end.setUTCDate(Math.min(d, new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate()) - 1);
    return end.toISOString().slice(0, 10);
  };

  return (
    <div>
      <p className="mb-2"><Link href="/admin/institutes" className="font-semibold text-brand-700 underline underline-offset-4">All institutes</Link></p>
      <PageHeader
        title={i.name}
        subtitle={[i.city, i.phone, `since ${formatDate(i.createdAt)}`].filter(Boolean).join(", ")}
        action={<PauseButton id={i.id} name={i.name} paused={paused} />}
      />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Status" value={<Badge tone={state.tone}>{state.text}</Badge>} />
        <StatCard label="Active students" value={sub.limit === null ? i.students : `${i.students} of ${sub.limit}`} hint={sub.limitState === "over" ? `More than they pay for${sub.upgradeBy ? `. Upgrade by ${formatDate(sub.upgradeBy)}` : ""}` : sub.limitState === "near" ? "Almost full" : undefined} />
        <StatCard label={sub.billing ? "Paid until" : "Trial until"} value={formatDate(sub.expiresAt)} hint={sub.phase === "grace" ? `View only after ${formatDate(sub.closesAt)}` : undefined} />
        <StatCard label="Plan" value={sub.plan?.name ?? "-"} hint={sub.billing ? (sub.billing === "YEARLY" ? "Pays yearly" : "Pays monthly") : undefined} />
      </div>

      <div className="grid gap-5">
        <Card>
          <CardHeader title="Admin login" subtitle="They add their own teachers and students" />
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {i.admins.map((a) => (
              <li key={a.id} className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-center">
                <div className="min-w-0"><p className="font-semibold text-slate-900">{a.name}</p><p className="break-all text-slate-600">{a.email}</p></div>
                <ResetPassword id={a.id} email={a.email} />
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Payments" subtitle="What this institute paid to Academy Dost" />
          {i.cancelledAt ? (
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 pb-5">
              <p className="text-lg text-slate-700">Cancelled on {formatDate(i.cancelledAt)}. Works until {formatDate(i.endsAt)}. {i.refundDue ? <b>Pay back {formatCurrency(i.refundDue)}.</b> : "Nothing to pay back."}</p>
              <KeepButton id={i.id} />
            </div>
          ) : (
            <>
              <PaymentForm id={i.id} from={day(from)} monthEnd={after(1)} yearEnd={after(12)} price={sub.plan?.monthlyPrice ?? null} />
              <div className="flex flex-wrap items-center gap-2 px-5 pb-5">
                {remind && <a href={remind} target="_blank" rel="noopener noreferrer" className="btn-row min-h-11 px-4">Remind on WhatsApp</a>}
                {i.bigger.map((p) => <UpgradeButton key={p.id} id={i.id} name={i.name} plan={p} />)}
                {i.leaving && <CancelButton id={i.id} name={i.name} until={formatDate(i.leaving.endsAt)} refund={i.leaving.refund} />}
              </div>
            </>
          )}
          {i.payments.length > 0 && (
            <Table head={["Paid for", "Amount", "How", "Received", "Actions"]} main={0}>
              {i.payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">{formatDate(p.periodStart)} to {formatDate(p.periodEnd)}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{formatCurrency(p.amount)}</td>
                  <td className="px-4 py-3">{p.method ?? "-"}</td>
                  <td className="px-4 py-3">{formatDate(p.paidAt)}</td>
                  <td className="px-4 py-3"><DeletePayment id={p.id} amount={formatCurrency(p.amount)} /></td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card>
          <CardHeader title="Institute details" />
          <EditInstituteForm plans={plans} year={rollYear()} values={{ id: i.id, name: i.name, code: i.code, city: i.city, phone: i.phone, planId: i.planId, trial: i.trialEndsAt ? day(new Date(i.trialEndsAt)) : "", codeLocked: i.codeLocked, slug: i.slug, addressLive: i.addressLive }} />
        </Card>

        <Card>
          <CardHeader title="Their public pages" subtitle="The institute can share these links" />
          <ul className="grid gap-2 px-5 pb-5">
            {[["Website", site], ["Login for this institute", i.addressLive ? `${site}/login` : `${ACADEMY_DOST_URL}/login?i=${i.slug}`], ["Admission form", `${site}/admissions`], ["Check a student", `${site}/verify`]].map(([label, href]) => (
              <li key={href}><a href={href} target="_blank" rel="noopener" className="break-all font-semibold text-brand-700 underline underline-offset-4">{label}</a></li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
