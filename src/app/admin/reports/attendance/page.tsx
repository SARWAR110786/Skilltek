import Link from "next/link";
import { connection } from "next/server";
import { Card, CardHeader, StatCard, Table } from "@/components/ui";
import { requireUser } from "@/lib/guard";
import { daysPercent, monthReport, percentText } from "@/lib/reports";
import { cell, choice, Empty, Files, ReportHead, type Search } from "../parts";

export default async function AttendanceReport({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  await requireUser("ADMIN", "attendance");
  const c = await choice(await searchParams), { pupils, days, classDays } = await monthReport(c.year, c.month, { course: c.course, batch: c.batch || undefined, kinds: ["attendance"] });
  const rows = pupils.map((p) => ({ ...p, d: days.get(p.id)! })).filter((r) => r.d.held > 0), sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + f(r), 0), held = sum((r) => r.d.held);
  const low = rows.filter((r) => daysPercent(r.d)! < 75).length, most = Math.max(0, ...classDays.values());
  return (
    <div>
      <ReportHead path="/admin/reports/attendance" title="Attendance report" subtitle={`${c.label}, ${c.courseTitle}`} c={c}>{rows.length > 0 && <Files kind="attendance" query={c.query} />}</ReportHead>
      <div className="mb-5 grid grid-cols-2 xl:grid-cols-4">
        <StatCard label="Class days" value={most} hint={c.course ? "Days with attendance" : "In the class with the most days"} />
        <StatCard label="Attendance" value={held ? percentText(Math.round((sum((r) => r.d.present) / held) * 1000) / 10) : "-"} hint="Of all students" />
        <StatCard label="Absent" value={sum((r) => r.d.absent.length)} hint="All students together" />
        <StatCard label="Below 75%" value={low} hint={low === 1 ? "Student" : "Students"} />
      </div>
      <Card>
        <CardHeader title="Each student" subtitle="Only days after the joining date are counted" />
        <Table head={["Student", "Class days", "Present", "Absent", "Attendance"]}>
          {rows.map((r) => { const p = daysPercent(r.d)!; return (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={cell}><Link href={`/admin/reports/students?student=${r.id}&year=${c.year}&month=${c.month}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">{r.name}</Link><p className="text-sm text-slate-500">{r.roll}{!c.course && `, ${r.course}`}</p></td>
              <td className={cell}>{r.d.held}</td><td className={cell}>{r.d.present}</td><td className={cell}>{r.d.absent.length}</td>
              <td className={`${cell} font-semibold ${p < 75 ? "text-rose-700" : "text-slate-900"}`}>{percentText(p)}</td>
            </tr>
          ); })}
          {!rows.length && <Empty cols={5}>No attendance was taken in {c.label}.</Empty>}
        </Table>
      </Card>
    </div>
  );
}
