import { Badge } from "@/components/ui";
import type { Line } from "@/lib/salary";
import { formatCurrency } from "@/lib/utils";

/** Shows how an amount was worked out, one line for each part. */
export function SalaryLines({ lines, hand, note }: { lines: Line[]; hand: { bonus: number; advance: number; deduction: number }; note?: string | null }) {
  const more = ([["Bonus", hand.bonus, "+"], ["Deduction", hand.deduction, "-"], ["Advance, already given", hand.advance, "-"]] as const).filter(([, n]) => n > 0);
  return (
    <ul className="grid gap-1.5">
      {lines.map((l) => <li key={l.label} className="flex justify-between gap-6"><span><b className="font-semibold text-slate-900">{l.label}</b> <span className="text-slate-600">{l.how}</span></span><span className="shrink-0 tabular-nums">{formatCurrency(l.amount)}</span></li>)}
      {more.map(([label, n, sign]) => <li key={label} className="flex justify-between gap-6"><b className="font-semibold text-slate-900">{label}</b><span className="shrink-0 tabular-nums">{sign} {formatCurrency(n)}</span></li>)}
      {note && <li className="text-slate-600">{note}</li>}
    </ul>
  );
}

export function PaidBadge({ net, paid }: { net: number; paid: number }) {
  if (net <= 0) return <Badge tone="gray">Nothing to pay</Badge>;
  if (paid >= net - 0.5) return <Badge tone="green">Paid</Badge>;
  return paid > 0 ? <Badge tone="blue">{formatCurrency(net - paid)} left</Badge> : <Badge tone="red">Not paid yet</Badge>;
}
