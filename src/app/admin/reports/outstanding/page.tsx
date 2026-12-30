import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Remind } from "@/components/remind";
import { ReportTabs } from "@/components/report-tabs";
import { Badge, Card, CardHeader, HeaderActions, PageHeader, Select, StatCard, Table } from "@/components/ui";
import { FilterForm } from "@/components/filter-form";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { requireUser } from "@/lib/guard";
import { outstanding } from "@/lib/outstanding";
import { readClass, reportClasses } from "@/lib/reports";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate } from "@/lib/utils";

export default async function OutstandingReport({ searchParams }: { searchParams: Promise<{ course?: string; late?: string }> }) {
  await connection();
  await requireUser("ADMIN", "fees");
  const sp = await searchParams, courses = await reportClasses();
  // ?course= a course, or one batch of a course with more than one.
  const course = courses.some((c) => c.id === sp.course) ? sp.course! : "", onlyLate = sp.late === "1", cls = await readClass(course);
  const all = await outstanding(cls.course ?? "", cls.batch), rows = onlyLate ? all.rows.filter((r) => r.late > 0) : all.rows;
  const q = new URLSearchParams({ ...(course ? { course } : {}), ...(onlyLate ? { late: "1" } : {}) }).toString(), title = cls.title ?? "All courses";
  const cell = "px-4 py-3 align-top";
  return (
    <div>
      <ReportTabs path="/admin/reports/outstanding" />
      <PageHeader
        title="Outstanding fees"
        subtitle={`Who still owes, today ${formatDate(new Date())}, ${title}`}
        action={rows.length > 0 ? (
          <HeaderActions>
            <a href={`/api/export/outstanding?${q}${q ? "&" : ""}format=pdf`} className="btn-row"><FileDown className="h-4 w-4" aria-hidden="true" /> Download PDF</a>
            <a href={`/api/export/outstanding?${q}${q ? "&" : ""}format=csv`} className="btn-row"><FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> Download Excel</a>
          </HeaderActions>
        ) : undefined}
      />
      <FilterForm className="page-filters">
        <Select name="course" defaultValue={course} aria-label="Class" className="sm:!w-56"><option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 px-1"><input type="checkbox" name="late" value="1" defaultChecked={onlyLate} className="h-5 w-5 accent-brand-600" />Only late</label>
      </FilterForm>
      <div className="mb-5 grid grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total outstanding" value={formatCurrency(onlyLate ? rows.reduce((n, r) => n + r.owes, 0) : all.total)} />
        <StatCard label="Students who owe" value={rows.length} />
        <StatCard label="Late, after the due date" value={formatCurrency(rows.reduce((n, r) => n + r.late, 0))} />
        <StatCard label="Unpaid challans" value={rows.reduce((n, r) => n + r.slips, 0)} />
      </div>
      <Card>
        <CardHeader title="Each student" subtitle="Largest amount first. Press a number to call, or Remind to send the fee message on WhatsApp" />
        <Table head={["Student", "Contact", "Months", "Owes", "Oldest due", "Remind"]}>
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={cell}>
                <Link href={`/admin/challans?student=${r.id}`} className="font-semibold text-brand-700 hover:underline">{r.name}</Link>
                <p className="text-sm text-slate-500">{r.roll}, {r.course}</p>
                {!r.active && <Badge tone="gray">Not active</Badge>}
              </td>
              <td className={cell}>
                {r.phones.length ? r.phones.map((p) => (
                  <p key={p.label + p.number} className="whitespace-nowrap"><a href={`tel:${p.number.replace(/[^0-9+]/g, "")}`} className="inline-flex min-h-8 items-center gap-1.5 font-medium text-slate-900 hover:text-brand-700"><Phone className="h-4 w-4 text-slate-500" aria-hidden="true" />{p.number}</a><span className="block text-sm text-slate-500">{p.label}</span></p>
                )) : <Link href={`/admin/students?edit=${r.id}`} className="text-sm text-brand-700 hover:underline">Add a phone number</Link>}
              </td>
              <td className={cell}>{r.months.join(", ")}</td>
              <td className={`${cell} whitespace-nowrap font-semibold text-slate-900`}>{formatCurrency(r.owes)}{r.late > 0 && r.late !== r.owes && <span className="block text-sm font-normal text-rose-700">{formatCurrency(r.late)} late</span>}</td>
              <td className={`${cell} whitespace-nowrap`}>{formatDate(r.oldestDue)}<span className={`block text-sm ${r.daysLate ? "text-rose-700" : "text-slate-500"}`}>{r.daysLate ? `${r.daysLate} ${r.daysLate === 1 ? "day" : "days"} late` : "Not due yet"}</span></td>
              <td className={cell}>
                <Remind studentId={r.id} name={r.name} to={r.to} text={r.text} last={r.reminded && formatDate(r.reminded)} today={r.remindedToday} />
                <span className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />{r.reminded ? `Last ${formatDate(r.reminded)}` : "Not reminded yet"}</span>
              </td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-600">{onlyLate ? "Nobody is late with a fee." : "Nobody owes a fee. All challans are paid."}</td></tr>}
        </Table>
      </Card>
    </div>
  );
}
