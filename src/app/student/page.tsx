import Link from "next/link";
import { connection } from "next/server";
import { ClipboardCheck, ClipboardList, FileText, ListChecks } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser, getStudentProfile } from "@/lib/guard";
import { studentWork, whenText, workOf } from "@/lib/batches";
import { Card, CardHeader } from "@/components/ui";
import { PortalCover, Ring } from "@/components/portal-cover";
import { challanBalance } from "@/lib/challan";
import { formatCurrency, formatDate, percent } from "@/lib/utils";
import { StudentTopRank } from "@/components/student-top-rank";
import { noticesFor, studentScope } from "@/lib/batches";

async function getData(studentId: string, courseId: string | null) {
  await connection();
  // Work of the student's batches, and work made for all batches of their courses.
  const scope = await studentWork({ id: studentId, courseId });
  const has = scope.batchIds.length > 0 || scope.courseIds.length > 0;
  const [notices, present, days, challans, quizzes, assignments] = await Promise.all([
    prisma.notice.findMany({
      where: noticesFor("STUDENTS", (await studentScope(studentId)).batchIds),
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      take: 4,
    }),
    prisma.attendance.count({ where: { studentId, status: "PRESENT" } }),
    prisma.attendance.count({ where: { studentId } }),
    prisma.challan.findMany({ where: { studentId, status: { not: "PAID" } }, orderBy: { dueDate: "asc" } }),
    has
      ? prisma.quiz.findMany({
          where: { status: "ASSIGNED", ...workOf(scope), attempts: { none: { studentId } } },
          orderBy: { createdAt: "desc" },
          select: { id: true, title: true, durationMinutes: true },
        })
      : [],
    has
      ? prisma.assignment.findMany({
          where: { status: "ASSIGNED", ...workOf(scope), submissions: { none: { studentId } } },
          orderBy: { dueDate: "asc" },
          select: { id: true, title: true, dueDate: true },
        })
      : [],
  ]);
  return { notices, present, days, challans, quizzes, assignments, batches: scope.batches };
}

export default async function StudentDashboard() {
  const user = await requireUser("STUDENT");
  const student = await getStudentProfile(user.id);

  if (!student) {
    return <Card><p className="p-10 text-center text-slate-500">Your student profile is not set up yet. Please contact the administration.</p></Card>;
  }

  const d = await getData(student.id, student.courseId);
  const attendance = percent(d.present, d.days);
  const due = d.challans.reduce((sum, c) => sum + challanBalance(c), 0);
  // The teacher of the student's batch in their own course; before batches, the course teacher.
  const own = d.batches.find((b) => b.courseId === student.courseId) ?? d.batches[0];
  const teacherName = own ? own.teacher : student.course?.teacher?.user.name ?? null;

  const todo = [
    ...d.assignments.map((a) => ({ key: a.id, href: `/student/assignments/${a.id}`, icon: ClipboardList, title: a.title, note: a.dueDate ? `Assignment, due ${formatDate(a.dueDate)}` : "Assignment", act: "Open" })),
    ...d.quizzes.map((q) => ({ key: q.id, href: `/student/quizzes/${q.id}`, icon: ListChecks, title: q.title, note: `Quiz, ${q.durationMinutes} minutes`, act: "Start" })),
    ...d.challans.map((c) => ({ key: c.id, href: "/student/challans", icon: FileText, title: c.title, note: `Fee, due ${formatDate(c.dueDate)}`, act: formatCurrency(challanBalance(c)) })),
  ];

  return (
    <div>
      <PortalCover title={`Hello, ${user.name.split(" ")[0]}`} line={student.course?.title ?? "No course assigned yet"} />

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 xl:grid-cols-4">
        {([
          ["Roll no", student.admissionNo, null],
          ["Teacher", teacherName ?? "Not assigned yet", null],
          ["Admitted", formatDate(student.admissionDate), null],
          ["Status", student.status.charAt(0) + student.status.slice(1).toLowerCase(), null],
        ] as const).map(([label, value, more]) => (
          <div key={label} className="min-w-0 bg-white px-5 py-3.5">
            <dt className="text-[15px] text-slate-500">{label}</dt>
            <dd className="break-words font-semibold text-slate-900">{value}</dd>
            {more && <dd className="break-words text-[15px] text-slate-600">{more}</dd>}
          </div>
        ))}
      </dl>

      {d.batches.some((b) => b.days.length || b.startTime || b.room) && (
        <section aria-label="Your class time" className="mt-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
          <h2 className="font-semibold text-slate-900">Your class time</h2>
          <ul className="mt-1 space-y-1">
            {d.batches.map((b) => (
              <li key={b.id} className="text-slate-700">
                <span className="font-medium text-slate-900">{b.course.title}{d.batches.length > 1 || b.name !== "Main batch" ? `, ${b.name}` : ""}:</span> {whenText(b)}{b.room ? `, room ${b.room}` : ""}{b.status === "COMPLETED" ? " (completed)" : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-4 grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 xl:grid-cols-[1.15fr_1.15fr_1.7fr]">
        <Link href="/student/attendance" className="group flex items-center gap-5 bg-white p-5 transition-colors hover:bg-slate-50">
          <Ring value={attendance} size={92} />
          <span>
            <span className="block text-lg font-semibold text-slate-900 group-hover:text-brand-700">Attendance</span>
            <span className="block text-slate-600">{d.days > 0 ? `${d.present} of ${d.days} classes` : "No classes marked yet"}</span>
          </span>
        </Link>
        <Link href="/student/challans" className="group flex flex-col justify-center bg-white p-5 transition-colors hover:bg-slate-50">
          <span className="text-lg font-semibold text-slate-900 group-hover:text-brand-700">{due > 0 ? "Fees to pay" : "Fees"}</span>
          <span className={`break-words text-[30px] font-semibold leading-tight tabular-nums ${due > 0 ? "text-brand-700" : "text-slate-900"}`}>{due > 0 ? formatCurrency(due) : "All paid"}</span>
          <span className="text-slate-600">{d.challans[0] ? `Next due ${formatDate(d.challans[0].dueDate)}` : "Nothing is due"}</span>
        </Link>
        <nav aria-label="Go to" className="grid grid-cols-3 gap-px bg-slate-200 sm:col-span-2 xl:col-span-1">
          {([["/student/assignments", "Assignments", ClipboardList, d.assignments.length], ["/student/quizzes", "Quizzes", ListChecks, d.quizzes.length], ["/student/assessments", "Results", ClipboardCheck, null]] as const).map(([href, label, Icon, n]) => (
            <Link key={href} href={href} className="group flex flex-col justify-center gap-2 bg-white p-4 transition-colors hover:bg-slate-50 sm:p-5">
              <Icon className="h-6 w-6 text-slate-500 group-hover:text-brand-600" />
              <span>
                <span className="block font-semibold text-slate-900 max-sm:text-[15px]">{label}</span>
                <span className="block text-[15px] text-slate-600">{n === null ? "Your marks" : n > 0 ? `${n} to do` : "All done"}</span>
              </span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="my-4 grid items-start gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="To do" subtitle={todo.length > 0 ? `${todo.length} ${todo.length === 1 ? "thing needs" : "things need"} you` : undefined} />
          <ul className="divide-y divide-slate-200/70 px-5 pb-3 pt-1">
            {todo.map(({ key, href, icon: Icon, title, note, act }) => (
              <li key={key}>
                <Link href={href} className="group flex items-center gap-4 py-3">
                  <Icon className="h-5 w-5 shrink-0 text-slate-500 group-hover:text-brand-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug text-slate-900 group-hover:text-brand-700">{title}</span>
                    <span className="block text-[15px] text-slate-600">{note}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-brand-600">{act}</span>
                </Link>
              </li>
            ))}
            {todo.length === 0 && <li className="py-5 text-slate-600">You are up to date. New work from your teacher shows here.</li>}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Notices" action={<Link href="/student/notices" className="shrink-0 font-semibold text-brand-600 hover:underline">View all</Link>} />
          <ul className="divide-y divide-slate-200/70 px-5 pb-3">
            {d.notices.map((n) => (
              <li key={n.id} className="py-3">
                <p className="font-semibold leading-snug text-slate-900">{n.title}</p>
                <p className="mt-1 line-clamp-2 text-slate-600">{n.body}</p>
                <p className="mt-1 text-[15px] text-slate-500">{formatDate(n.createdAt)}</p>
              </li>
            ))}
            {d.notices.length === 0 && <li className="py-6 text-slate-600">No notices.</li>}
          </ul>
        </Card>
      </div>

      <StudentTopRank studentId={student.id} studentName={user.name} courseId={student.courseId} courseTitle={student.course?.title ?? null} />
    </div>
  );
}
