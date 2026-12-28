import Link from "next/link";
import { connection } from "next/server";
import { Card, CardHeader, StatCard, Table } from "@/components/ui";
import { forArea, getSession } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { percentText } from "@/lib/reports";
import { studentReports } from "@/lib/student-report";
import { cn } from "@/lib/utils";
import { cell, choice, Empty, ReportHead, type Search } from "../parts";

export default async function StudentsReport({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  await requireUser("ADMIN", "students");
  const sp = await searchParams, c = await choice(sp), user = await getSession(), fees = Boolean(user && forArea(user, "fees").role === "ADMIN");
  const month = `year=${c.year}&month=${c.month}`, rows = await studentReports(c.year, c.month, sp.student ? { student: sp.student } : { course: c.course, batch: c.batch || undefined }, fees), one = sp.student ? rows[0] : undefined;

  if (one) return (
    <div>
      <ReportHead path="/admin/reports/students" title={one.name} subtitle={`${one.roll}, ${one.course}${one.father ? `, father ${one.father}` : ""}`} c={{ ...c, course: c.course || one.courseId, pick: c.pick || one.courseId }} student={one.id}><a href={`/api/report/student?student=${one.id}&${month}`} target="_blank" rel="noreferrer" className="btn-row min-h-11">PDF</a><Link href={`/admin/reports/students?${month}&course=${one.courseId}`} className="btn-row min-h-11">Whole class</Link></ReportHead>
      <div className="mb-5 grid grid-cols-2 xl:grid-cols-5">
        <StatCard label={`Result, ${c.label}`} value={percentText(one.overall)} hint={one.place || "Nothing to count this month"} />
        {one.parts.map((p) => <StatCard key={p.name} label={p.name} value={percentText(p.percent)} hint={p.note} />)}
      </div>
      <Card className="mb-5"><dl className="divide-y divide-slate-200">
        <div className="px-5 py-4 sm:flex sm:gap-6"><dt className="w-40 shrink-0 text-slate-500">Absent on</dt><dd className="text-slate-900">{one.absent.length ? one.absent.join(", ") : "No absent day"}</dd></div>
        {one.fees && <div className="px-5 py-4 sm:flex sm:gap-6"><dt className="w-40 shrink-0 text-slate-500">Fee of the month</dt><dd className="text-slate-900">{one.fees}</dd></div>}
      </dl></Card>
      <Card>
        <CardHeader title="Work of the month" />
        <Table head={["Work", "Type", "Date", "Result"]} side={3}>
          {one.work.map((w, i) => <tr key={i} className="hover:bg-slate-50"><td className={`${cell} font-medium text-slate-900`}>{w.title}</td><td className={cell}>{w.kind}</td><td className={`${cell} whitespace-nowrap`}>{w.day}</td><td className={cn(cell, "font-semibold", w.low ? "text-rose-700" : "text-slate-900")}>{w.result}</td></tr>)}
          {!one.work.length && <Empty cols={4}>No assignment, assessment or quiz in {c.label}.</Empty>}
        </Table>
      </Card>
    </div>
  );
  return (
    <div>
      <ReportHead path="/admin/reports/students" title="Student reports" subtitle={`${c.label}, ${c.courseTitle}`} c={c}>{rows.length > 0 && <a href={`/api/report/student?${c.query}`} target="_blank" rel="noreferrer" className="btn-row min-h-11 max-sm:!w-full">PDF of all students</a>}</ReportHead>
      {sp.student && <p role="status" className="mb-4 text-slate-700">This student has no class now, so there is no monthly report.</p>}
      <Card>
        <CardHeader title="Each student" subtitle="Press a name to open the report" />
        <Table head={["Student", "Attendance", "Assignments", "Assessments", "Quizzes", "Result"]} side={5}>
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={cell}><Link href={`/admin/reports/students?student=${r.id}&${month}`} className="font-semibold text-brand-700 hover:underline">{r.name}</Link><p className="text-sm text-slate-500">{r.roll}{!c.course && `, ${r.course}`}</p></td>
              {r.parts.map((p) => <td key={p.name} className={cell}>{percentText(p.percent)}</td>)}
              <td className={`${cell} font-semibold text-slate-900`}>{percentText(r.overall)}</td>
            </tr>
          ))}
          {!rows.length && <Empty cols={6}>No students in this class.</Empty>}
        </Table>
      </Card>
    </div>
  );
}
