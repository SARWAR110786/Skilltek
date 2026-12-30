import Link from "next/link";
import { connection } from "next/server";
import { BookOpen, ChevronRight, GraduationCap, MessageSquare, Plus, Users } from "lucide-react";
import { requireOffice } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { AREAS } from "@/lib/staff-areas";
import { Alert, Badge, Button, Card, CardHeader, HeaderActions, PageHeader, linkButton } from "@/components/ui";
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

/** The first page of a staff login: its own pages, and no money or numbers of the institute. */
function StaffHome({ name, areas, no }: { name: string; areas: string[]; no?: string }) {
  const mine = AREAS.filter((a) => areas.includes(a.key));
  return (
    <div>
      {no === "page" && <Alert tone="error">This page is not open for your login. Ask the owner if you need it.</Alert>}
      {no === "delete" && <Alert tone="error">Your login cannot delete. Ask the owner.</Alert>}
      <PageHeader title={`Welcome, ${name}`} subtitle={mine.length ? "These parts of the portal are open for you" : "Nothing is open for your login yet. Ask the owner."} />
      {mine.length > 0 && (
        <Card><ul className="divide-y divide-slate-200">{mine.map((a) => <li key={a.key}><Link href={a.pages[0]} className="flex min-h-16 items-center justify-between gap-4 px-5 text-lg font-semibold text-slate-900 transition-colors hover:bg-slate-50 hover:text-brand-700">{a.name}<ChevronRight className="h-5 w-5 shrink-0 text-slate-400" /></Link></li>)}</ul></Card>
      )}
    </div>
  );
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ no?: string }> }) {
  await connection();
  const user = await requireOffice();
  if (user.role === "STAFF") return <StaffHome name={user.name} areas={user.areas ?? []} no={(await searchParams).no} />;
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
          <HeaderActions primary={<Link href="/admin/students#add" className={linkButton.primary}><Plus className="h-4 w-4" aria-hidden="true" /> Add student</Link>}>
            <Link href="/admin/challans#add" className={linkButton.secondary}>Issue challans</Link>
            <Link href="/admin/expenses#add" className={linkButton.secondary}>Add expense</Link>
          </HeaderActions>
        }
      />

      {/* This month: collected, less expenses, is what is left */}
      <section aria-label={`Money in ${s.monthLabel}`} className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
        {([
          ["Fees collected", s.current.collected, collectedChange == null ? `${s.current.paidCount} payments` : `${Math.abs(collectedChange)}% ${collectedChange >= 0 ? "more" : "less"} than last month`, "/admin/reports"],
          ["Expenses", s.current.expenses, expenseChange == null ? `${s.current.expenseCount} entries` : `${Math.abs(expenseChange)}% ${expenseChange >= 0 ? "more" : "less"} than last month`, "/admin/expenses"],
          [loss ? "Net loss" : "Net profit", s.current.net, "Collected minus expenses", "/admin/reports"],
          ["Unpaid fees", s.outstanding, `${s.unpaidCount} unpaid, ${s.overdue} overdue`, "/admin/challans"],
        ] as const).map(([label, value, hint, href]) => (
          <Link key={label} href={href} className="min-w-0 bg-white px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5 sm:py-4">
            <span className="block text-[15px] text-slate-600">{label}</span>
            <span className={`mt-0.5 block break-words text-[clamp(21px,2.1vw,30px)] font-semibold leading-tight tabular-nums ${label === "Net loss" ? "text-rose-700" : "text-slate-900"}`}>{formatCurrency(value)}</span>
            <span className="mt-0.5 block text-sm text-slate-500 sm:text-[15px]">{hint}</span>
          </Link>
        ))}
      </section>

      <nav aria-label="Institute" className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
        {[
          { label: "Students", value: s.studentCount, icon: Users, href: "/admin/students" },
          { label: "Teachers", value: s.teacherCount, icon: GraduationCap, href: "/admin/teachers" },
          { label: "Courses", value: s.courseCount, icon: BookOpen, href: "/admin/courses" },
          { label: "New forms", value: s.enquiryCount, icon: MessageSquare, href: "/admin/enquiries" },
        ].map(({ label, value, icon: Icon, href }) => (
          <Link key={label} href={href} className="group flex min-h-13 min-w-0 items-center gap-3 bg-white px-4 py-2.5 transition-colors hover:bg-slate-50 sm:px-5">
            <Icon className="h-5 w-5 shrink-0 text-slate-500 group-hover:text-brand-600 max-sm:hidden" />
            <span className="min-w-0 flex-1 text-slate-700 group-hover:text-brand-700">{label}</span>
            <span className="text-lg font-semibold tabular-nums text-slate-900">{value}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Collected and spent" subtitle={`Totals of ${s.year}, chart of the last 6 months`} action={<Link href="/admin/reports" className="shrink-0 font-semibold text-brand-600 hover:underline">Monthly report</Link>} />
          <dl className="grid grid-cols-3 gap-x-3 px-5 pt-1 sm:flex sm:gap-x-9">
            {([["Collected", s.ytd.collected, "bg-brand-600"], ["Spent", s.ytd.expenses, "bg-brand-300"], [s.ytd.net < 0 ? "Net loss" : "Net profit", s.ytd.net, ""]] as const).map(([label, n, dot]) => (
              <div key={label}>
                <dt className="flex items-center gap-1.5 text-[15px] text-slate-600">{dot && <span className={`h-2.5 w-2.5 shrink-0 rounded-[2px] ${dot}`} />}<span>{label}<span className="max-sm:hidden"> in {s.year}</span></span></dt>
                <dd className="font-semibold sm:text-lg tabular-nums text-slate-900">{formatCurrency(n)}</dd>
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
                  <div className="h-1.5 bg-slate-200">
                    <div className="h-1.5 bg-brand-600" style={{ width: `${pct}%` }} />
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
                    {c.student.admissionNo}, {formatDate(c.paidDate ?? c.updatedAt)}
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
              <div key={e.id} className="flex items-center justify-between gap-4 px-5 py-3">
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
