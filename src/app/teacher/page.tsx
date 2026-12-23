import Link from "next/link";
import { connection } from "next/server";
import { CalendarCheck, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser, getTeacherProfile } from "@/lib/guard";
import { Badge, Card, CardHeader, StatCard, Table } from "@/components/ui";
import { PortalCover, coverMain, coverSide } from "@/components/portal-cover";
import { formatDate, percent } from "@/lib/utils";

async function getData(teacherId: string, courseIds: string[]) {
  await connection();
  const [courses, studentCount, quizzes, assignments, students, attendance, recentQuizzes, recentAssignments] =
    await Promise.all([
      prisma.course.findMany({
        where: { id: { in: courseIds } },
        orderBy: { title: "asc" },
        include: { _count: { select: { students: true, quizzes: true, assignments: true } } },
      }),
      prisma.student.count({ where: { courseId: { in: courseIds } } }),
      prisma.quiz.count({ where: { teacherId } }),
      prisma.assignment.count({ where: { teacherId } }),
      prisma.student.findMany({
        where: { courseId: { in: courseIds } },
        select: { id: true, courseId: true },
      }),
      prisma.attendance.findMany({
        where: { student: { courseId: { in: courseIds } } },
        select: { studentId: true, status: true },
      }),
      prisma.quiz.findMany({
        where: { teacherId },
        include: { course: true, _count: { select: { questions: true, attempts: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.assignment.findMany({
        where: { teacherId },
        include: { course: true, _count: { select: { submissions: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

  const courseOf = new Map(students.map((s) => [s.id, s.courseId]));
  const tally = new Map<string, { present: number; total: number }>();
  for (const rec of attendance) {
    const courseId = courseOf.get(rec.studentId);
    if (!courseId) continue;
    const t = tally.get(courseId) ?? { present: 0, total: 0 };
    t.total += 1;
    if (rec.status === "PRESENT") t.present += 1;
    tally.set(courseId, t);
  }
  const attendancePct: Record<string, number> = {};
  for (const c of courses) {
    const t = tally.get(c.id);
    attendancePct[c.id] = t ? percent(t.present, t.total) : 0;
  }

  return { courses, studentCount, quizzes, assignments, recentQuizzes, recentAssignments, attendancePct };
}

export default async function TeacherDashboard() {
  const user = await requireUser("TEACHER");
  const teacher = await getTeacherProfile(user.id);
  const teacherId = teacher?.id ?? "";
  const courseIds = teacher?.courses.map((c) => c.id) ?? [];
  const data = await getData(teacherId, courseIds);

  return (
    <div>
      <PortalCover
        title={`Hello, ${user.name.split(" ")[0]}`}
        line={`${courseIds.length} ${courseIds.length === 1 ? "course" : "courses"} and ${data.studentCount} ${data.studentCount === 1 ? "student" : "students"} with you.`}
      >
        <Link href="/teacher/attendance" className={coverMain}><CalendarCheck className="h-5 w-5" /> Mark attendance</Link>
        <Link href="/teacher/quizzes#add" className={coverSide}><Plus className="h-5 w-5" /> Create quiz</Link>
      </PortalCover>

      <div className="mt-4 grid grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students" value={data.studentCount} />
        <StatCard label="Courses" value={courseIds.length} />
        <StatCard label="Quizzes" value={data.quizzes} />
        <StatCard label="Assignments" value={data.assignments} />
      </div>

      <Card className="mt-4 overflow-hidden">
        <CardHeader title="Your courses" />
        <Table head={["Course", "Students", "Attendance", "Quizzes", "Assignments"]}>
          {data.courses.map((c) => (
            <tr key={c.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-800">{c.title}</td>
              <td className="px-4 py-3 text-slate-600">{c._count.students}</td>
              <td className="px-4 py-3">
                <AttendanceBadge pct={data.attendancePct[c.id] ?? 0} has={c._count.students > 0} />
              </td>
              <td className="px-4 py-3 text-slate-600">{c._count.quizzes}</td>
              <td className="px-4 py-3 text-slate-600">{c._count.assignments}</td>
            </tr>
          ))}
          {data.courses.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">No courses assigned yet.</td></tr>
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
                  <p className="text-sm text-slate-500">{q.course.title}, {q._count.questions} questions, {q.totalMarks} marks</p>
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
                    {a.course.title}, {a._count.submissions} {a._count.submissions === 1 ? "submission" : "submissions"}{a.dueDate ? `, due ${formatDate(a.dueDate)}` : ""}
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
