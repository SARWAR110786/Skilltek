import Link from "next/link";
import { connection } from "next/server";
import { Card, CardHeader, StatCard, Table } from "@/components/ui";
import { requireUser } from "@/lib/guard";
import { monthReport, percentText, sumOf, WORDS, workSum, type WorkKind } from "@/lib/reports";
import { formatDate, parseDateInput } from "@/lib/utils";
import { cell, choice, Empty, Files, ReportHead, type Search } from "./parts";

export async function WorkPage({ kind, sp }: { kind: WorkKind; sp: Search }) {
  await connection();
  await requireUser("ADMIN", "tests");
  const c = await choice(sp), w = WORDS[kind], { pupils, work } = await monthReport(c.year, c.month, { course: c.course, batch: c.batch || undefined, kinds: [kind] });
  const items = work.map((x) => ({ ...x, sum: workSum(x) })), rows = pupils.map((p) => ({ ...p, sum: sumOf(work, p.id) })).filter((r) => r.sum.given > 0);
  const known = rows.filter((r) => r.sum.percent != null), average = known.length ? Math.round((known.reduce((n, r) => n + r.sum.percent!, 0) / known.length) * 10) / 10 : null, total = (k: "done" | "missing" | "waiting") => items.reduce((n, x) => n + x.sum[k], 0);
  return (
    <div>
      <ReportHead path={`/admin/reports/${kind}`} title={`${w.title} report`} subtitle={`${c.label}, ${c.courseTitle}`} c={c}>{rows.length > 0 && <Files kind={kind} query={c.query} />}</ReportHead>
      <div className="mb-5 grid grid-cols-2 xl:grid-cols-4">
        <StatCard label={`${w.title} this month`} value={items.length} />
        <StatCard label={w.done} value={total("done")} hint={total("waiting") ? `${total("waiting")} waiting for marks` : "All of them have marks"} />
        <StatCard label={w.missing} value={total("missing")} />
        <StatCard label="Average" value={percentText(average)} hint="Of all students" />
      </div>
      <Card className="mb-5">
        <CardHeader title={`Each ${w.one.toLowerCase()}`} />
        <Table head={[w.one, "Date", w.done, w.missing, "Class average"]}>
          {items.map((x) => (
            <tr key={x.id} className="hover:bg-slate-50">
              <td className={cell}><p className="font-medium text-slate-900">{x.title}</p><p className="text-sm text-slate-500">{x.course}, {+x.total.toFixed(1)} marks</p></td>
              <td className={`${cell} whitespace-nowrap`}>{formatDate(parseDateInput(x.day))}</td>
              <td className={cell}>{x.sum.done} of {x.sum.of}</td>
              <td className={cell}>{x.sum.missing}</td>
              <td className={`${cell} font-semibold text-slate-900`}>{x.sum.average == null ? "No marks yet" : percentText(x.sum.average)}</td>
            </tr>
          ))}
          {!items.length && <Empty cols={5}>No {w.title.toLowerCase()} in {c.label}.</Empty>}
        </Table>
      </Card>
      {rows.length > 0 && (
        <Card>
          <CardHeader title="Each student" subtitle={`${w.missing} counts as 0. Work that waits for marks is left out.`} />
          <Table head={["Student", "Given", w.done, w.missing, "Average"]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className={cell}><Link href={`/admin/reports/students?student=${r.id}&year=${c.year}&month=${c.month}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">{r.name}</Link><p className="text-sm text-slate-500">{r.roll}{!c.course && `, ${r.course}`}</p></td>
                <td className={cell}>{r.sum.given}</td><td className={cell}>{r.sum.done}</td><td className={cell}>{r.sum.missing}</td>
                <td className={`${cell} font-semibold text-slate-900`}>{percentText(r.sum.percent)}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
