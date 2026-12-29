import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guard";
import { teacherScope, whenText } from "@/lib/batches";
import { Badge, Card, CardHeader, PageHeader, Table } from "@/components/ui";

/** The teacher's own batches: time, room and seats. They see these, the office changes them. */
export default async function TeacherCoursesPage() {
  await connection();
  const user = await requireUser("TEACHER");
  const scope = await teacherScope(user.id);
  const counts = new Map(
    (
      await prisma.batchStudent.groupBy({ by: ["batchId"], where: { batchId: { in: scope.batchIds }, leftAt: null }, _count: { _all: true } })
    ).map((r) => [r.batchId, r._count._all]),
  );

  return (
    <div>
      <PageHeader title="My batches" subtitle={`${scope.batches.length} batch${scope.batches.length === 1 ? "" : "es"} assigned to you`} />

      <Card>
        <CardHeader title="Batches" subtitle="Days, time, room and seats are set by the office" />
        <Table head={["Batch", "Days and time", "Room", "Students", "Actions"]}>
          {scope.batches.map((b) => {
            const n = counts.get(b.id) ?? 0;
            return (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{b.course.title}</p>
                  <p className="text-sm text-slate-500">
                    {b.name}
                    {b.completed && <span className="ml-2"><Badge tone="gray">Completed</Badge></span>}
                  </p>
                </td>
                <td className="px-4 py-3 text-slate-600">{b.days.length || b.startTime ? whenText(b) : <span className="text-slate-500">Not set yet</span>}</td>
                <td className="px-4 py-3 text-slate-600">{b.room || <span className="text-slate-500">Not set</span>}</td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">
                  {n}
                  {b.seats ? <span className="text-slate-500"> of {b.seats} seats</span> : null}
                </td>
                <td className="px-4 py-3">
                  <Link href={`/teacher/students?batch=${b.id}`} className="btn-row">
                    View students
                  </Link>
                </td>
              </tr>
            );
          })}
          {scope.batches.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">No batch assigned yet.</td></tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
