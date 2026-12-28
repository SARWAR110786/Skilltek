import { OPEN_COURSE } from "@/lib/batches";
import { requireUser } from "@/lib/guard";
import { ImportPanel } from "@/components/import-panel";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { AddPanel } from "@/components/add-panel";
import { connection } from "next/server";
import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  StatCard,
  Table,
} from "@/components/ui";
import { formatCurrency, formatDate, dateInputValue } from "@/lib/utils";
import {
  CHALLAN_STATUS_META,
  MONTHS,
  isOverdue,
  monthName,
  payableAmount,
} from "@/lib/challan";
import { ConfirmDelete } from "@/components/confirm-delete";
import { StudentsAutoSearch } from "@/components/students-auto-search";
import { createChallan, deleteChallan, markChallanPaid, updateChallan } from "./actions";
import { ScrollTabs } from "@/components/scroll-tabs";
import { challanItems } from "@/lib/challan";
import { FeeItems } from "@/components/fee-items";
import { PrintMany } from "./PrintMany";
import { RemindAll, type Debtor } from "./RemindAll";
import { Remind } from "@/components/remind";
import { reminderText, whatsappNumber } from "@/lib/reminder";
import { FinanceTabs } from "@/components/finance-tabs";
import { ChallanStudentPicker } from "@/components/challan-student-picker";

async function getData() {
  await connection();
  const [challans, students, courses, setting, reminders] = await Promise.all([
    prisma.challan.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        student: { include: { user: true, course: { select: { title: true } } } },
      },
    }),
    prisma.student.findMany({
      orderBy: { user: { name: "asc" } },
      include: { user: true, course: { select: { title: true } } },
    }),
    prisma.course.findMany({ where: OPEN_COURSE, orderBy: { title: "asc" } }),
    prisma.setting.findFirst({ select: { instituteName: true } }),
    prisma.feeReminder.findMany(),
  ]);
  return { challans, students, courses, institute: setting?.instituteName ?? "SkillTek", reminded: new Map(reminders.map((r) => [r.studentId, r.at])) };
}

type ChallanRow = Awaited<ReturnType<typeof getData>>["challans"][number];

type Period = { key: string; label: string; short: string };

function periodOf(c: ChallanRow): Period {
  const month = c.feeMonth ?? c.createdAt.getMonth() + 1;
  const year = c.feeYear ?? c.createdAt.getFullYear();
  return {
    key: `${year}-${String(month).padStart(2, "0")}`,
    label: `${monthName(month - 1)} ${year}`,
    short: `${MONTHS[month - 1].slice(0, 3)} ${year}`,
  };
}

function groupByPeriod(challans: ChallanRow[]) {
  const groups = new Map<string, { period: Period; items: ChallanRow[] }>();
  for (const c of challans) {
    const period = periodOf(c);
    const group = groups.get(period.key);
    if (group) group.items.push(c);
    else groups.set(period.key, { period, items: [c] });
  }
  return Array.from(groups.values()).sort((a, b) =>
    b.period.key.localeCompare(a.period.key),
  );
}

const ERRORS: Record<string, string> = {
  required: "Select a course and at least one student, plus month, year, at least one fee and due date.",
  student: "The selected student was not found.",
  inactive: "Dropout or passout students cannot be issued new challans.",
  batch: "Some ticked students are not in that batch now, or the batch is completed. Open the form again and pick the class.",
  number: "Could not generate a challan number. Please try again.",
};

const EDIT_ERRORS: Record<string, string> = {
  editdue: "Choose a due date.",
  editamount: "Write at least one fee with an amount, and choose the month.",
  editless: "The total cannot be less than the money already received.",
  editchanged: "Someone changed this challan in the meantime. Please look again.",
};

export default async function ChallansPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    skipped?: string;
    from?: string;
    to?: string;
    paid?: string;
    deleted?: string;
    q?: string;
    student?: string;
    view?: string;
    course?: string;
    month?: string;
    edit?: string;
    changed?: string;
  }>;
}) {
  await requireUser("ADMIN", "fees");
  const { challans, students, courses, institute, reminded } = await getData();
  const sp = await searchParams;
  const error = sp.error ? ERRORS[sp.error] : null;
  const createdCount = Math.max(0, Math.floor(Number(sp.created) || 0));
  const skippedCount = Math.max(0, Math.floor(Number(sp.skipped) || 0));
  const query = (sp.q ?? "").trim();
  const search = query.toLowerCase();

  const course = courses.some((c) => c.id === sp.course) ? (sp.course as string) : "";
  const courseTitle = courses.find((c) => c.id === course)?.title ?? "";
  const selectedStudent = students.find((s) => s.id === sp.student) ?? null;
  // Billing is by batch: the running batches, and who is in each now.
  const [running, memberships] = await Promise.all([
    prisma.batch.findMany({ where: { status: "ACTIVE" }, orderBy: [{ course: { title: "asc" } }, { createdAt: "asc" }], select: { id: true, name: true, fee: true, course: { select: { title: true, _count: { select: { batches: true } } } } } }),
    prisma.batchStudent.findMany({ where: { leftAt: null, batch: { status: "ACTIVE" } }, select: { studentId: true, batchId: true, fee: true } }),
  ]);
  const billClasses = running.map((b) => ({ id: b.id, title: b.course._count.batches > 1 ? `${b.course.title}, ${b.name}` : b.course.title, fee: b.fee }));
  const showAll = sp.view === "all";
  // The fee months that have challans, newest first, for the list on the left.
  const inCourse = challans.filter((c) => !course || c.student.courseId === course);
  const months = [...new Map(inCourse.map((c) => [periodOf(c).key, periodOf(c)])).values()].sort((a, b) => b.key.localeCompare(a.key)).map((p) => {
    const own = inCourse.filter((c) => periodOf(c).key === p.key);
    return { ...p, count: own.length, unpaid: own.reduce((n, c) => n + (c.status === "PAID" ? 0 : payableAmount(c) - c.paidAmount), 0) };
  });
  const feeMonth = months.some((m) => m.key === sp.month) ? (sp.month as string) : "";
  const editing = sp.edit ? challans.find((c) => c.id === sp.edit) : undefined;

  const filtered = challans.filter((c) => {
    if (course && c.student.courseId !== course) return false;
    if (feeMonth && periodOf(c).key !== feeMonth) return false;
    if (!search) return true;
    const student = c.student;
    return (
      student.user.name.toLowerCase().includes(search) ||
      student.admissionNo.toLowerCase().includes(search)
    );
  });
  const scoped = selectedStudent
    ? filtered.filter((c) => c.studentId === selectedStudent.id)
    : filtered;

  const outstanding = scoped.reduce(
    (acc, c) => acc + (c.status === "PAID" ? 0 : payableAmount(c)),
    0,
  );
  const collected = scoped.reduce((acc, c) => acc + c.paidAmount, 0);
  const overdueCount = scoped.filter(isOverdue).length;

  const studentsWithChallans = students.filter((s) =>
    filtered.some((c) => c.studentId === s.id),
  );

  const now = new Date();
  const defaultDue = dateInputValue(new Date(Date.now() + 7 * 86400000));
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  const listQuery = new URLSearchParams();
  if (course) listQuery.set("course", course);
  if (feeMonth) listQuery.set("month", feeMonth);
  if (query) listQuery.set("q", query);
  const monthHref = (key: string) => {
    const q = new URLSearchParams();
    if (course) q.set("course", course);
    if (query) q.set("q", query);
    if (showAll) q.set("view", "all");
    if (selectedStudent) q.set("student", selectedStudent.id);
    if (key) q.set("month", key);
    return `/admin/challans${q.size ? `?${q}` : ""}`;
  };
  const listHref = `/admin/challans${listQuery.toString() ? `?${listQuery}` : ""}`;
  const allQuery = new URLSearchParams(listQuery);
  allQuery.set("view", "all");
  const allHref = `/admin/challans?${allQuery}`;

  const grouped = groupByPeriod(scoped);
  const detailBack = showAll ? allHref : listHref;
  const detailQuery = new URLSearchParams(listQuery);
  if (selectedStudent) detailQuery.set("student", selectedStudent.id);
  const currentBack = selectedStudent
    ? `/admin/challans?${detailQuery}`
    : showAll
      ? allHref
      : listHref;

  /** Reminds about everything this student still owes, not only about one slip. */
  function remindCell(studentId: string) {
    const student = students.find((s) => s.id === studentId);
    const owed = challans.filter((c) => c.studentId === studentId && c.status !== "PAID");
    if (!student || owed.length === 0) return null;
    const last = reminded.get(studentId);
    return (
      <Remind
        studentId={studentId} name={student.user.name} to={whatsappNumber(student.guardianPhone, student.user.phone)}
        text={reminderText(student.user.name, institute, owed.map((c) => ({ month: periodOf(c).label, amount: payableAmount(c) - c.paidAmount, dueDate: c.dueDate })))}
        last={last ? formatDate(last) : null} today={Boolean(last && dateInputValue(last) === dateInputValue(new Date()))}
      />
    );
  }

  const courseList = courses.map((c) => ({ id: c.id, title: c.title }));
  const debtors: Debtor[] = students.flatMap((s) => {
    const owed = challans.filter((c) => c.studentId === s.id && c.status !== "PAID");
    if (!owed.length) return [];
    const last = reminded.get(s.id);
    return [{
      id: s.id, name: s.user.name, roll: s.admissionNo, courseId: s.courseId ?? "", late: owed.some(isOverdue), to: whatsappNumber(s.guardianPhone, s.user.phone),
      owes: formatCurrency(owed.reduce((n, c) => n + payableAmount(c) - c.paidAmount, 0)), today: Boolean(last && dateInputValue(last) === dateInputValue(new Date())),
      text: reminderText(s.user.name, institute, owed.map((c) => ({ month: periodOf(c).label, amount: payableAmount(c) - c.paidAmount, dueDate: c.dueDate }))),
    }];
  });

  function remindedLine(studentId: string) {
    const last = reminded.get(studentId);
    return last ? <p className="text-sm text-slate-500">Last reminded {formatDate(last)}</p> : null;
  }

  /** The same place in every row: Remind, or why there is nothing to remind. */
  function remindColumn(studentId: string, paid: boolean) {
    if (paid) return <span className="text-sm text-slate-500">Paid</span>;
    return remindCell(studentId) ?? <span className="text-sm text-slate-500">Nothing due</span>;
  }

  function actionCell(c: ChallanRow) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {c.status !== "PAID" && (
          <form action={markChallanPaid}>
            <input type="hidden" name="id" value={c.id} />
            <input type="hidden" name="back" value={currentBack} />
            <AskButton
              size="sm"
              ask={`Mark ${formatCurrency(payableAmount(c))} as received?`}
              note={`${c.student.user.name}, roll no ${c.student.admissionNo}. Challan ${c.challanNo}, ${periodOf(c).label}.`}
              yes="Yes, mark as paid"
            >
              Mark as paid
            </AskButton>
          </form>
        )}
        <Link href={`${currentBack}${currentBack.includes("?") ? "&" : "?"}edit=${c.id}`} scroll={false} className="btn-row" aria-label={`Edit challan ${c.challanNo}`}>Edit</Link>
        <a href={`/api/challan/${c.id}/pdf`} target="_blank" rel="noreferrer" className="btn-row">
          Open PDF
        </a>
        <ConfirmDelete
          action={deleteChallan}
          message={`Delete challan ${c.challanNo} of ${c.student.user.name} (${periodOf(c).label})? This cannot be undone.`}
          fields={
            <>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="back" value={currentBack} />
            </>
          }
        >
          <Trash2 className="h-4 w-4" />
        </ConfirmDelete>
      </div>
    );
  }

  const searchBox = (
    <div className="flex flex-wrap items-center gap-2">
      <form method="get" className="flex items-center gap-2">
        {query && <input type="hidden" name="q" value={query} />}
        {showAll && <input type="hidden" name="view" value="all" />}
        {feeMonth && <input type="hidden" name="month" value={feeMonth} />}
        <Select aria-label="Course" name="course" defaultValue={course} className="!w-auto">
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
        <Button type="submit" size="sm" variant="secondary">
          Show
        </Button>
      </form>
      <StudentsAutoSearch defaultValue={query} courseFilter={course || undefined} />
    </div>
  );

  return (
    <div>
      <FinanceTabs active="challans" />
      <PageHeader
        title="Fee challans"
        subtitle={
          selectedStudent
            ? `${scoped.length} challan${scoped.length === 1 ? "" : "s"} for ${selectedStudent.user.name}`
            : `${studentsWithChallans.length} student${studentsWithChallans.length === 1 ? "" : "s"} with challans${courseTitle ? `, ${courseTitle}` : ""}`
        }
      
        action={
          <>
          <ImportPanel kind="challans" />
          <AddPanel title="Print challans" subtitle="For a whole class in one PDF" label="Print class" icon="print" id="print"><div className="px-5 py-5 sm:px-7"><PrintMany slips={challans.map((c) => { const p = periodOf(c); return { month: p.key, label: p.label, courseId: c.student.courseId ?? "", unpaid: c.status !== "PAID" }; })} courses={courseList} start={dateInputValue().slice(0, 7)} /></div></AddPanel>
          <AddPanel title="Remind everyone" subtitle="Students who still owe a fee" label="Remind all" icon="message" id="remind"><div className="px-5 py-5 sm:px-7"><RemindAll people={debtors} courses={courseList} /></div></AddPanel>
          <AddPanel title="Issue a fee challan" subtitle="For one student or a whole course" label="Issue challans" id="add" notice={error && <Alert tone="error">{error}</Alert>} open={Boolean(error) && sp.error !== "inuse"}>
        <form action={createChallan} className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            {/* Not a <Field>: that wraps a <label>, which would hijack checkbox clicks. */}
            <div>
              <span className="mb-1.5 block font-semibold text-slate-800">
                Class &amp; students
              </span>
              <ChallanStudentPicker
                courses={billClasses}
                students={students
                  .filter((s) => s.exitReason === null)
                  .map((s) => {
                    const mine = memberships.filter((m) => m.studentId === s.id);
                    return {
                      id: s.id,
                      name: s.user.name,
                      admissionNo: s.admissionNo,
                      classIds: mine.map((m) => m.batchId),
                      fees: Object.fromEntries(mine.filter((m) => m.fee != null).map((m) => [m.batchId, m.fee as number])),
                    };
                  })}
              />
              <span className="mt-1 block text-sm text-slate-500">
                Pick a class, then tick the students to bill (all are ticked by default). One
                challan is created for each ticked student.
              </span>
            </div>
          </div>
          <Field label="Month">
            <Select name="feeMonth" defaultValue={String(now.getMonth() + 1)} required>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Year">
            <Select name="feeYear" defaultValue={String(now.getFullYear())} required>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </Field>
          <div className="col-span-2">
            <Field
              label="Fees"
            >
              <FeeItems />
            </Field>
          </div>
          <Field label="Due date">
            <Input name="dueDate" type="date" defaultValue={defaultDue} required />
          </Field>
          <Field
            label="Late fee"
            hint="Charged automatically if paid after the due date."
          >
            <Input
              name="lateFee"
              type="number"
              min={0}
              step="any"
              defaultValue={0}
              placeholder="e.g. 500"
            />
          </Field>
          <div className="form-end">
            <AskButton ask="Issue these challans?" yes="Yes, issue challans" review note="Each student gets a challan in their portal.">Issue challans</AskButton>
          </div>
        </form>
      </AddPanel>
          </>
        }
      />

      {error && <Alert tone="error">{error}</Alert>}
      {createdCount > 0 && (
        <Alert tone="success">
          {createdCount === 1
            ? "Challan created successfully."
            : `${createdCount} challans created successfully.`}
          {skippedCount > 0 &&
            ` ${skippedCount} dropout/passout student${skippedCount === 1 ? " was" : "s were"} skipped.`}
          {sp.from && sp.to && <> <a href={`/api/challan/pdf?${new URLSearchParams({ from: sp.from, to: sp.to })}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">Print {createdCount === 1 ? "it" : "all"} now</a></>}
        </Alert>
      )}
      {sp.paid === "1" && <Alert tone="success">Payment recorded. The challan is marked as paid.</Alert>}
      {sp.deleted === "1" && <Alert tone="success">Challan deleted successfully.</Alert>}
      {sp.changed === "1" && <Alert tone="success">Challan changed.</Alert>}

      <div className="mb-5 grid grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total challans" value={scoped.length} />
        <StatCard
          label="Outstanding"
          value={formatCurrency(outstanding)}
          hint="Not yet received"
          tone="amber"
        />
        <StatCard
          label="Collected"
          value={formatCurrency(collected)}
          hint="Total received"
          tone="green"
        />
        <StatCard
          label="Overdue"
          value={overdueCount}
          hint="Past due date"
          tone="red"
        />
      </div>

      <div className="xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:items-start xl:gap-5">
        <div className="xl:hidden">
          <ScrollTabs label="Fee month" active={feeMonth || "all"}>
            {[{ key: "", label: "All months" }, ...months].map((m) => (
              <Link key={m.key || "all"} href={monthHref(m.key)} scroll={false} aria-current={m.key === feeMonth ? "page" : undefined} className={`-mb-px flex min-h-11 items-center whitespace-nowrap border-b-2 font-semibold transition-colors ${m.key === feeMonth ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}>{m.label}</Link>
            ))}
          </ScrollTabs>
        </div>
        <aside className="hidden xl:sticky xl:top-4 xl:block" aria-label="Fee month">
          <Card>
            <p className="border-b border-slate-200 px-4 py-3 font-semibold text-slate-900">Fee month</p>
            <nav className="max-h-[70vh] overflow-y-auto p-2">
              {[{ key: "", label: "All months", count: inCourse.length, unpaid: inCourse.reduce((n, c) => n + (c.status === "PAID" ? 0 : payableAmount(c) - c.paidAmount), 0) }, ...months].map((m) => (
                <Link key={m.key || "all"} href={monthHref(m.key)} scroll={false} aria-current={m.key === feeMonth ? "page" : undefined} className={`block rounded-lg px-3 py-2.5 transition-colors ${m.key === feeMonth ? "bg-brand-50 text-brand-800" : "text-slate-700 hover:bg-slate-50"}`}>
                  <span className="flex items-center justify-between gap-2 font-semibold"><span>{m.label}</span><span className="text-sm font-normal text-slate-500">{m.count}</span></span>
                  <span className={`block text-sm ${m.unpaid > 0 ? "text-rose-700" : "text-slate-500"}`}>{m.unpaid > 0 ? `${formatCurrency(m.unpaid)} unpaid` : "All paid"}</span>
                </Link>
              ))}
            </nav>
          </Card>
        </aside>
        <div className="min-w-0">
      {selectedStudent ? (
        <Card>
          <CardHeader
            title={`Challans, ${selectedStudent.user.name}`}
            subtitle={`${selectedStudent.admissionNo}${selectedStudent.course ? `, ${selectedStudent.course.title}` : ""}`}
            action={
              <Link
                href={detailBack}
                className="btn-row"
              >
                Back to list
              </Link>
            }
          />
          {grouped.length === 0 ? (
            <p className="px-5 py-10 text-center text-base text-slate-500">
              No challans found for this student with the current filters.
            </p>
          ) : (
            <div className="space-y-6 p-5">
              {grouped.map(({ period, items }) => (
                <div key={period.key}>
                  <div className="mb-2 flex items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-700">{period.label}</h3>
                    <span className="text-slate-500">{items.length} challan{items.length === 1 ? "" : "s"}</span>
                  </div>
                  <div className="same-cols overflow-hidden rounded-xl border border-slate-200">
                    <Table head={["Challan no", "Particulars", "Amount", "Status", "Remind", "Actions"]}>
                      {items.map((c) => {
                        const meta = CHALLAN_STATUS_META[c.status];
                        return (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3  text-sm text-slate-600">{c.challanNo}</td>
                            <td className="px-4 py-3 text-slate-600">{c.title}</td>
                            <td className="px-4 py-3 font-medium text-slate-800">
                              {formatCurrency(c.amount)}
                              {c.lateFee > 0 && (
                                <p className="text-sm font-normal text-rose-700">
                                  + {formatCurrency(c.lateFee)} late fee
                                </p>
                              )}
                              {c.paidAmount > 0 && (
                                <p className="text-sm font-normal text-emerald-700">
                                  {formatCurrency(c.paidAmount)} received
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <Badge tone={meta.tone}>{meta.label}</Badge>
                              {isOverdue(c) && <p className="mt-1 text-sm text-rose-700">Overdue</p>}
                            </td>
                            <td className="px-4 py-3">{remindColumn(c.studentId, c.status === "PAID")}</td>
                  <td className="px-4 py-3">{actionCell(c)}</td>
                          </tr>
                        );
                      })}
                    </Table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : showAll ? (
        <Card>
          <CardHeader title="All challans" action={searchBox} />
          <Table head={["Student", "Particulars", "Amount", "Status", "Remind", "Actions"]}>
            {filtered.map((c) => {
              const meta = CHALLAN_STATUS_META[c.status];
              return (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{c.student.user.name}</p>
                    <p className="text-sm text-slate-500">
                      {c.student.admissionNo}
                      {c.student.course ? `, ${c.student.course.title}` : ""}
                    </p>
                    {c.status !== "PAID" && remindedLine(c.studentId)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.title}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {formatCurrency(c.amount)}
                    {c.lateFee > 0 && (
                      <p className="text-sm font-normal text-rose-700">
                        + {formatCurrency(c.lateFee)} late fee
                      </p>
                    )}
                    {c.paidAmount > 0 && (
                      <p className="text-sm font-normal text-emerald-700">
                        {formatCurrency(c.paidAmount)} received
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    {isOverdue(c) && <p className="mt-1 text-sm text-rose-700">Overdue</p>}
                  </td>
                  <td className="px-4 py-3">{remindColumn(c.studentId, c.status === "PAID")}</td>
                  <td className="px-4 py-3">{actionCell(c)}</td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-base text-slate-500">
                  No challans yet. Press Issue challans to begin.
                </td>
              </tr>
            )}
          </Table>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Challans by student" action={searchBox} />
          <Table head={["Student", "Challans", "Outstanding", "Remind", "Actions"]}>
            {studentsWithChallans.map((s) => {
              const own = filtered.filter((c) => c.studentId === s.id);
              const due = own.reduce(
                (acc, c) => acc + (c.status === "PAID" ? 0 : payableAmount(c)),
                0,
              );
              return (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{s.user.name}</p>
                    <p className="text-sm text-slate-500">
                      {s.admissionNo}{s.course ? `, ${s.course.title}` : ""}
                    </p>
                    {due > 0 && remindedLine(s.id)}
                  </td>
                  <td className="px-4 py-3">
                    {own.length}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">{formatCurrency(due)}</td>
                  <td className="px-4 py-3">{remindColumn(s.id, due <= 0)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/challans?student=${s.id}${listQuery.toString() ? `&${listQuery}` : ""}`}
                      className="btn-row"
                    >
                      View challans
                    </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
            {studentsWithChallans.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">
                  No students with challans yet. Press Issue challans to begin.
                </td>
              </tr>
            )}
          </Table>
          <div className="border-t border-slate-100 px-5 py-3 text-right">
            <Link
              href={allHref}
              className="text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              See every challan in one list
            </Link>
          </div>
        </Card>
      )}

        </div>
      </div>

      {editing && (() => {
        const p = periodOf(editing), paidAll = editing.status === "PAID";
        const [ey, em] = p.key.split("-").map(Number);
        return (
          <AddPanel key={editing.id} title={`Change challan ${editing.challanNo}`} subtitle={`${editing.student.user.name}, ${p.label}`} back={currentBack} notice={sp.error && EDIT_ERRORS[sp.error] && <Alert tone="error">{EDIT_ERRORS[sp.error]}</Alert>}>
            <form action={updateChallan} className="grid grid-cols-2 gap-4">
              <input type="hidden" name="id" value={editing.id} />
              <input type="hidden" name="back" value={currentBack} />
              {paidAll ? (
                <p className="col-span-2 text-slate-700">This challan is paid, {formatCurrency(editing.paidAmount)} received. Its amount and month stay as they are. You can change the due date and the note.</p>
              ) : (
                <>
                  <Field label="Fee month" required>
                    <Select name="feeMonth" defaultValue={String(em)}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</Select>
                  </Field>
                  <Field label="Year" required>
                    <Select name="feeYear" defaultValue={String(ey)}>{[ey - 1, ey, ey + 1].map((y) => <option key={y} value={y}>{y}</option>)}</Select>
                  </Field>
                  <div className="col-span-2"><span className="mb-1.5 block font-semibold text-slate-800">Fees</span><FeeItems start={challanItems(editing)} /></div>
                  <Field label="Late fee" hint="Charged if paid after the due date"><Input name="lateFee" type="number" min={0} step="any" defaultValue={editing.lateFee || 0} /></Field>
                  {editing.paidAmount > 0 && <p className="col-span-2 text-sm text-slate-600">{formatCurrency(editing.paidAmount)} is already received, so the total cannot be less than that.</p>}
                </>
              )}
              <Field label="Due date" required><Input name="dueDate" type="date" defaultValue={dateInputValue(editing.dueDate)} required /></Field>
              <Field label="Note"><Input name="notes" defaultValue={editing.notes ?? ""} maxLength={500} /></Field>
              <div className="form-end"><AskButton ask="Save the changes to this challan?" yes="Yes, save" review note="The student sees the new challan in their portal.">Save changes</AskButton></div>
            </form>
          </AddPanel>
        );
      })()}
    </div>
  );
}
