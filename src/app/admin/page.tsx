import Link from "next/link";
import { connection } from "next/server";
import { BookOpen, GraduationCap, MessageSquare, Plus, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Button, Card, CardHeader, PageHeader } from "@/components/ui";
import { BarsChart } from "@/components/charts";
import { dateInputValue, formatCurrency, formatDate } from "@/lib/utils";
import { MONTHS, isOverdue, payableAmount } from "@/lib/challan";
import { buildFinanceReport, type MonthRow } from "@/lib/finance";

export const instant = false;

async function getStats() {
  await connection();
  const today = dateInputValue();
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));

  const [
    thisYear,
    lastYear,
    unpaid,
    recentPayments,
    studentCount,
    teacherCount,
    courseCount,
    enquiryCount,
    recentEnquiries,
    recentNotices,
  ] = await Promise.all([
    buildFinanceReport(year),
    month < 6 ? buildFinanceReport(year - 1) : Promise.resolve(null),
    prisma.challan.findMany({
      where: { status: { not: "PAID" } },
      select: { amount: true, lateFee: true, paidAmount: true, status: true, dueDate: true },
    }),
    prisma.challan.findMany({
      where: { paidAmount: { gt: 0 } },
      orderBy: [{ paidDate: "desc" }, { updatedAt: "desc" }],
      take: 6,
      select: {
        id: true,
        challanNo: true,
        paidAmount: true,
        paidDate: true,
        updatedAt: true,
        student: { select: { admissionNo: true, user: { select: { name: true } } } },
      },
    }),
    prisma.student.count({ where: { exitReason: null } }),
    prisma.teacher.count(),
    prisma.course.count({ where: { active: true } }),
    prisma.enquiry.count({ where: { status: "NEW", service: null } }),
    prisma.enquiry.findMany({
      where: { service: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { course: true },
    }),
    prisma.notice.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  const current = thisYear.months[month - 1];
  const previous: MonthRow | undefined =
    month > 1 ? thisYear.months[month - 2] : lastYear?.months[11];

  // Last 6 months, crossing into last year when needed.
  const months = [...(lastYear?.months ?? []), ...thisYear.months.slice(0, month)].slice(-6);
  const chart = months.map((m) => ({
    month: m.short,
    Collected: m.collected,
    Expenses: m.expenses,
  }));

  // Every unpaid challan, any month: what is still owed (late fee once overdue).
  const outstanding = unpaid.reduce((s, c) => s + Math.max(0, payableAmount(c) - c.paidAmount), 0);
  const overdue = unpaid.filter(isOverdue).length;

  const categories = Array.from(thisYear.expensesByCategory.get(current.key)?.entries() ?? []).sort(
    (a, b) => b[1] - a[1],
  );

  return {
    year,
    monthLabel: `${MONTHS[month - 1]} ${year}`,
    current,
    previous,
    ytd: thisYear.totals,
    chart,
    outstanding,
    overdue,
    unpaidCount: unpaid.length,
    categories,
    recentPayments,
    studentCount,
    teacherCount,
    courseCount,
    enquiryCount,
    recentEnquiries,
    recentNotices,
  };
}

function change(now: number, before: number | undefined) {
  if (before == null || before === 0) return null;
  return Math.round(((now - before) / before) * 100);
}

export default async function AdminDashboard() {
  const s = await getStats();
  const collectedChange = change(s.current.collected, s.previous?.collected);
  const expenseChange = change(s.current.expenses, s.previous?.expenses);
  const loss = s.current.net < 0;

  return (
    <div>
      <PageHeader
        title="Overview"
        subtitle={s.monthLabel}
        action={
          <>
            <Link href="/admin/expenses#add"><Button variant="secondary">Add expense</Button></Link>
            <Link href="/admin/challans#add"><Button variant="secondary">Issue challans</Button></Link>
            <Link href="/admin/students#add"><Button><Plus className="h-4 w-4" /> Add student</Button></Link>
          </>
        }
      />

      {/* The month as a sum: collected, less expenses, is what is left */}
      <section aria-label={`Money in ${s.monthLabel}`} className="grid overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-[1fr_1fr_1fr_1.15fr]">
        {([
          ["", "Fees collected", s.current.collected, collectedChange == null ? `${s.current.paidCount} payments` : `${Math.abs(collectedChange)}% ${collectedChange >= 0 ? "more" : "less"} than last month`],
          ["−", "Expenses", s.current.expenses, expenseChange == null ? `${s.current.expenseCount} entries` : `${Math.abs(expenseChange)}% ${expenseChange >= 0 ? "more" : "less"} than last month`],
          ["=", loss ? "Net loss" : "Net profit", s.current.net, "Collected minus expenses"],
        ] as const).map(([sign, label, value, hint]) => (
          <div key={label} className={sign === "=" ? "relative bg-brand-600 px-5 py-4 text-white md:pl-8" : "relative px-5 py-4 max-md:border-b max-md:border-slate-200 md:pl-8 md:first:pl-5"}>
            {sign && <span aria-hidden="true" className={sign === "=" ? "absolute -left-3.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-lg font-semibold leading-none text-slate-700 max-md:hidden" : "absolute -left-3.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-lg font-semibold leading-none text-slate-700 max-md:hidden"}>{sign}</span>}
            <p className={sign === "=" ? "text-[15px] text-white" : "text-[15px] text-slate-600"}>{label}</p>
            <p className="mt-0.5 break-words text-[clamp(24px,2.1vw,30px)] font-semibold leading-tight tabular-nums">{formatCurrency(value)}</p>
            <p className={sign === "=" ? "mt-0.5 text-[15px] text-white" : "mt-0.5 text-[15px] text-slate-500"}>{hint}</p>
          </div>
        ))}
        <Link href="/admin/challans" className="px-5 py-4 transition-colors hover:bg-slate-50 max-md:border-t max-md:border-slate-200 md:pl-6">
          <p className="text-[15px] text-slate-600">Unpaid fees, all months</p>
          <p className="mt-0.5 break-words text-[clamp(24px,2.1vw,30px)] font-semibold leading-tight tabular-nums text-slate-900">{formatCurrency(s.outstanding)}</p>
          <p className="mt-0.5 text-[15px] text-slate-500">{s.unpaidCount} unpaid challan{s.unpaidCount === 1 ? "" : "s"}, {s.overdue} overdue</p>
        </Link>
      </section>

      <nav aria-label="Institute" className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 xl:grid-cols-4">
        {[
          { label: "Students", value: s.studentCount, icon: Users, href: "/admin/students" },
          { label: "Teachers", value: s.teacherCount, icon: GraduationCap, href: "/admin/teachers" },
          { label: "Active courses", value: s.courseCount, icon: BookOpen, href: "/admin/courses" },
          { label: "New admissions", value: s.enquiryCount, icon: MessageSquare, href: "/admin/enquiries" },
        ].map(({ label, value, icon: Icon, href }) => (
          <Link key={label} href={href} className="group flex items-center gap-3 bg-white px-5 py-3.5 transition-colors hover:bg-slate-50">
            <Icon className="h-5 w-5 shrink-0 text-slate-500 group-hover:text-brand-600" />
            <span className="flex-1 text-slate-700 group-hover:text-brand-700">{label}</span>
            <span className="text-xl font-semibold tabular-nums text-slate-900">{value}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Collected and spent" subtitle="Last 6 months" action={<Link href="/admin/reports" className="shrink-0 font-semibold text-brand-600 hover:underline">Monthly report</Link>} />
          <dl className="flex flex-wrap gap-x-9 gap-y-3 px-5 pt-2">
            {([["Collected", s.ytd.collected, "bg-brand-600"], ["Spent", s.ytd.expenses, "bg-brand-300"], [s.ytd.net < 0 ? "Net loss" : "Net profit", s.ytd.net, "bg-slate-950"]] as const).map(([label, n, dot]) => (
              <div key={label}>
                <dt className="flex items-center gap-2 text-slate-600"><span className={`h-2.5 w-2.5 rounded-full ${dot}`} />{label} in {s.year}</dt>
                <dd className="text-lg font-semibold tabular-nums text-slate-900">{formatCurrency(n)}</dd>
              </div>
            ))}
          </dl>
          <div className="p-4">
            <BarsChart
              data={s.chart}
              xKey="month"
              series={[
                { key: "Collected", color: "#0a5fe0" },
                { key: "Expenses", color: "#85bdfb" },
              ]}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Where money went"
            subtitle={s.monthLabel}
            action={
              <Link href="/admin/expenses" className="shrink-0 font-semibold text-brand-600 hover:underline">
                View all
              </Link>
            }
          />
          <div className="space-y-3 p-5">
            {s.categories.length === 0 && (
              <p className="text-base text-slate-500">No expenses recorded this month.</p>
            )}
            {s.categories.slice(0, 6).map(([name, amount]) => {
              const pct = s.current.expenses ? Math.round((amount / s.current.expenses) * 100) : 0;
              return (
                <div key={name}>
                  <div className="mb-1 flex justify-between text-base">
                    <span className="font-medium text-slate-700">{name}</span>
                    <span className="text-slate-500">{formatCurrency(amount)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Latest fee payments"
            action={
              <Link href="/admin/challans" className="shrink-0 font-semibold text-brand-600 hover:underline">
                View all
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {s.recentPayments.length === 0 && (
              <p className="p-5 text-base text-slate-500">No payments received yet.</p>
            )}
            {s.recentPayments.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium text-slate-700">{c.student.user.name}</p>
                  <p className="truncate text-sm text-slate-500">
                    {c.student.admissionNo}, {c.challanNo}, {formatDate(c.paidDate ?? c.updatedAt)}
                  </p>
                </div>
                <span className="shrink-0 text-base font-semibold text-emerald-700">
                  {formatCurrency(c.paidAmount)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Latest admission forms"
            action={<Link href="/admin/enquiries" className="shrink-0 font-semibold text-brand-600 hover:underline">View all</Link>}
          />
          <div className="divide-y divide-slate-100">
            {s.recentEnquiries.length === 0 && (
              <p className="p-5 text-base text-slate-500">No admission forms yet.</p>
            )}
            {s.recentEnquiries.map((e) => (
              <div key={e.id} className="flex items-center justify-between px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium text-slate-700">{e.name}</p>
                  <p className="truncate text-sm text-slate-500">
                    {e.course?.title ?? e.phone ?? e.email ?? "No contact"}
                  </p>
                </div>
                <Badge tone={e.status === "NEW" ? "amber" : e.status === "ADMITTED" ? "green" : "gray"}>
                  {e.status.charAt(0) + e.status.slice(1).toLowerCase()}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Latest notices"
            action={<Link href="/admin/notices" className="shrink-0 font-semibold text-brand-600 hover:underline">View all</Link>}
          />
          <div className="divide-y divide-slate-100">
            {s.recentNotices.length === 0 && (
              <p className="p-5 text-base text-slate-500">No notices yet.</p>
            )}
            {s.recentNotices.map((n) => (
              <div key={n.id} className="px-5 py-3">
                <p className="truncate text-base font-medium text-slate-700">{n.title}</p>
                <p className="text-sm text-slate-500">{formatDate(n.createdAt)}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

    </div>
  );
}
