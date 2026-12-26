import { connection } from "next/server";
import { PaidBadge, SalaryLines } from "@/components/salary-parts";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { MONTHS } from "@/lib/challan";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import type { Line } from "@/lib/salary";
import { formatCurrency } from "@/lib/utils";

/** A teacher sees only the own approved salaries. */
export default async function MySalaryPage() {
  await connection();
  const user = await requireUser("TEACHER");
  const mine = await prisma.salary.findMany({ where: { approvedAt: { not: null }, staff: { teacher: { userId: user.id } } }, orderBy: [{ year: "desc" }, { month: "desc" }] });
  return (
    <div>
      <PageHeader title="My salary" subtitle="Every month after the office has approved it" />
      {mine.length === 0 ? <EmptyState title="No salary yet" description="Your salary is shown here when the office approves it." /> : (
        <Card>
          <ul className="divide-y divide-slate-200">
            {mine.map((s) => (
              <li key={s.id} className="grid gap-x-8 gap-y-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(8rem,auto)_auto]">
                <p className="text-lg font-semibold text-slate-900">{MONTHS[s.month - 1]} {s.year}</p>
                <SalaryLines lines={(s.lines ?? []) as Line[]} hand={s} note={s.note} />
                <div className="lg:text-right"><p className="text-xl font-semibold tabular-nums text-slate-900">{formatCurrency(s.net ?? 0)}</p><PaidBadge net={s.net ?? 0} paid={s.paid} /></div>
                <div><a href={`/api/salary/${s.id}/pdf`} target="_blank" rel="noreferrer" className="btn-row">Slip</a></div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
