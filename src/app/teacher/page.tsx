import Link from "next/link";
import { connection } from "next/server";
import { CalendarCheck, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guard";
import { teacherScope, whenText, workOf } from "@/lib/batches";
import { Badge, Card, CardHeader, StatCard, Table } from "@/components/ui";
import { PortalCover, coverMain, coverSide } from "@/components/portal-cover";
import { formatDate, percent } from "@/lib/utils";

type Scope = Awaited<ReturnType<typeof teacherScope>>;

/** Everything on the home page comes from the teacher's own batches. */
async function getData(scope: Scope) {
  await connection();
  const batchIds = scope.batchIds;
  const work = workOf(scope);
  const [members, quizList, assignmentList, quizzes, assignments, newRows, oldRows, recentQuizzes, recentAssignments] =
    await Promise.all([
      prisma.batchStudent.findMany({ where: { batchId: { in: batchIds } }, select: { batchId: true, studentId: true, leftAt: true } }),
      prisma.quiz.findMany({ where: work, select: { batchId: true, courseId: true } }),
      prisma.assignment.findMany({ where: work, select: { batchId: true, courseId: true } }),
      prisma.quiz.count({ where: work }),
      prisma.assignment.count({ where: work }),
      prisma.attendance.groupBy({ by: ["batchId", "status"], where: { batchId: { in: batchIds } }, _count: { _all: true } }),
      // Rows from before batches: they count for the student's batch of the same course.
      prisma.attendance.findMany({
        where: { batchId: null, student: { batches: { some: { batchId: { in: batchIds } } } } },
        select: { studentId: true, status: true, student: { select: { courseId: true } } },
      }),
      prisma.quiz.findMany({
        where: work,
        include: { course: true, batch: { select: { name: true } }, _count: { select: { questions: true, attempts: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.assignment.findMany({
        where: work,
        include: { course: true, batch: { select: { name: true } }, _count: { select: { submissions: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

  const courseOf = new Map(scope.batches.map((b) => [b.id, b.courseId]));
  const tally = new Map<string, { present: number; total: number }>();
  const add = (batchId: string, status: string, n: number) => {
    const t = tally.get(batchId) ?? { present: 0, total: 0 };
    t.total += n;
    if (status === "PRESENT") t.present += n;
    tally.set(batchId, t);
  };
  for (const r of newRows) if (r.batchId) add(r.batchId, r.status, r._count._all);
  const batchesOfStudent = new Map<string, string[]>();
  for (const m of members) batchesOfStudent.set(m.studentId, [...(batchesOfStudent.get(m.studentId) ?? []), m.batchId]);
  for (const r of oldRows) {
    for (const b of new Set(batchesOfStudent.get(r.studentId) ?? [])) if (courseOf.get(b) === r.student.courseId) add(b, r.status, 1);
  }

  const now = members.filter((m) => m.leftAt === null);
  const rows = scope.batches.map((b) => {
    const t = tally.get(b.id);
    const of = (list: { batchId: string | null; courseId: string }[]) => list.filter((w) => w.batchId === b.id || (w.batchId === null && w.courseId === b.courseId)).length;
    return {
      ...b,
      students: now.filter((m) => m.batchId === b.id).length,
      attendance: t ? percent(t.present, t.total) : null,
      quizzes: of(quizList),
      assignments: of(assignmentList),
    };
  });
  const studentCount = new Set(now.map((m) => m.studentId)).size;
  return { rows, studentCount, quizzes, assignments, recentQuizzes, recentAssignments };
}

export default async function TeacherDashboard() {
  const user = await requireUser("TEACHER");
  const scope = await teacherScope(user.id);
  const data = await getData(scope);
  const n = scope.batches.length;

  return (
    <div>
      <PortalCover
        title={`Hello, ${user.name.split(" ")[0]}`}
        line={n === 0 ? "No batch assigned yet. The office will give you one." : `${n} ${n === 1 ? "batch" : "batches"} and ${data.studentCount} ${data.studentCount === 1 ? "student" : "students"} with you.`}
      >
        <Link href="/teacher/attendance" className={coverMain}><CalendarCheck className="h-5 w-5" /> Mark attendance</Link>
        <Link href="/teacher/quizzes#add" className={coverSide}><Plus className="h-5 w-5" /> Create quiz</Link>
      </PortalCover>

      <div className="mt-4 grid grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" value={data.studentCount} />
        <StatCard label="Batches" value={n} />
        <StatCard label="Quizzes" value={data.quizzes} />
        <StatCard label="Assignments" value={data.assignments} />
      </div>

      <Card className="mt-4 overflow-hidden">
        <CardHeader title="Your batches" action={<Link href="/teacher/courses" className="shrink-0 font-semibold text-brand-600 hover:underline">Times and rooms</Link>} />
        <Table head={["Batch", "Students", "Attendance", "Quizzes", "Assignments"]}>
          {data.rows.map((b) => (
            <tr key={b.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{b.course.title}</p>
                <p className="text-sm text-slate-500">{b.name}, {whenText(b)}</p>
              </td>
              <td className="px-4 py-3 tabular-nums text-slate-600">{b.students}</td>
              <td className="px-4 py-3">
                <AttendanceBadge pct={b.attendance ?? 0} has={b.attendance !== null} />
              </td>
              <td className="px-4 py-3 tabular-nums text-slate-600">{b.quizzes}</td>
              <td className="px-4 py-3 tabular-nums text-slate-600">{b.assignments}</td>
            </tr>
          ))}
          {data.rows.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">No batch assigned yet.</td></tr>
          )}
        </Table>
      </Card>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Latest quizzes" action={<Link href="/teacher/quizzes" className="shrink-0 font-semibold text-brand-600 hover:underline">View all</Link>} />
          <ul className="divide-y divide-slate-100">
            {data.recentQuizzes.map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div>
                  <p className="font-medium text-slate-800">{q.title}</p>
                  <p className="text-sm text-slate-500">{q.course.title}{q.batch ? `, ${q.batch.name}` : ""}, {q._count.questions} questions, {q.totalMarks} marks</p>
                </div>
                <Badge tone={q.status === "ASSIGNED" ? "green" : "gray"}>{q.status === "ASSIGNED" ? "Assigned" : "Draft"}</Badge>
              </li>
            ))}
            {data.recentQuizzes.length === 0 && <li className="p-8 text-center text-base text-slate-500">No quizzes yet.</li>}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Latest assignments" action={<Link href="/teacher/assignments" className="shrink-0 font-semibold text-brand-600 hover:underline">View all</Link>} />
          <ul className="divide-y divide-slate-100">
            {data.recentAssignments.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div>
                  <p className="font-medium text-slate-800">{a.title}</p>
                  <p className="text-sm text-slate-500">
                    {a.course.title}{a.batch ? `, ${a.batch.name}` : ""}, {a._count.submissions} {a._count.submissions === 1 ? "submission" : "submissions"}{a.dueDate ? `, due ${formatDate(a.dueDate)}` : ""}
                  </p>
                </div>
                <Badge tone={a.status === "ASSIGNED" ? "green" : "gray"}>{a.status === "ASSIGNED" ? "Assigned" : "Draft"}</Badge>
              </li>
            ))}
            {data.recentAssignments.length === 0 && <li className="p-8 text-center text-base text-slate-500">No assignments yet.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function AttendanceBadge({ pct, has }: { pct: number; has: boolean }) {
  if (!has) return <span className="text-slate-500">—</span>;
  const tone = pct >= 75 ? "green" : pct >= 50 ? "amber" : "red";
  return <Badge tone={tone}>{pct}%</Badge>;
}
