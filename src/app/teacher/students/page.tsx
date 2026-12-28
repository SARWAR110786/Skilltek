import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guard";
import { Alert, Badge, Card, CardHeader, PageHeader, Table } from "@/components/ui";
import { StudentsAutoSearch } from "@/components/students-auto-search";
import { studentStatusLabel, studentStatusTone } from "@/lib/student-status";
import { teacherScope } from "@/lib/batches";
import type { Prisma } from "@/generated/prisma/client";

/** Students of the teacher's own batches only: the batch decides, not the course. */
async function getStudents(batchIds: string[], query?: string) {
  await connection();
  const q = query?.trim();
  const inBatch: Prisma.StudentWhereInput = { batches: { some: { batchId: { in: batchIds }, leftAt: null } } };
  const where: Prisma.StudentWhereInput = q
    ? {
        ...inBatch,
        OR: [
          { admissionNo: { contains: q, mode: "insensitive" } },
          { cnic: { contains: q, mode: "insensitive" } },
          { guardianName: { contains: q, mode: "insensitive" } },
          { guardianPhone: { contains: q, mode: "insensitive" } },
          { user: { name: { contains: q, mode: "insensitive" } } },
          { user: { email: { contains: q, mode: "insensitive" } } },
          { user: { phone: { contains: q, mode: "insensitive" } } },
          { course: { title: { contains: q, mode: "insensitive" } } },
        ],
      }
    : inBatch;

  return prisma.student.findMany({
    where,
    include: {
      user: true,
      batches: { where: { batchId: { in: batchIds }, leftAt: null }, select: { batchId: true } },
    },
    orderBy: { admissionNo: "asc" },
  });
}

export default async function TeacherStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string; batch?: string; q?: string }>;
}) {
  const user = await requireUser("TEACHER");
  const scope = await teacherScope(user.id);
  const sp = await searchParams;
  // ?batch= one of the teacher's batches; ?course= (old links) the teacher's batches of that course.
  const chosen = scope.batches.filter((b) => (sp.batch ? b.id === sp.batch : sp.course ? b.courseId === sp.course : true));
  const batchIds = (sp.batch || sp.course) && chosen.length ? chosen.map((b) => b.id) : scope.batchIds;
  const one = chosen.length === 1 && (sp.batch || sp.course) ? chosen[0] : null;
  const query = (sp.q ?? "").trim();
  const students = await getStudents(batchIds, query || undefined);
  const titleOf = new Map(scope.batches.map((b) => [b.id, b.title]));

  return (
    <div>
      <PageHeader
        title={one ? `Students, ${one.title}` : "Students"}
        subtitle={`${students.length} student${students.length === 1 ? "" : "s"}${query ? ` matching "${query}"` : ""}`}
      />
      {scope.batches.length === 0 && <Alert tone="info">No batch assigned yet. Your students show here once the office gives you a batch.</Alert>}
      <Card>
        <CardHeader
          title={one ? `Students in ${one.title}` : "Students in your batches"}
          action={<StudentsAutoSearch defaultValue={query} courseFilter={sp.course || undefined} />}
        />
        <Table head={["Student", "Roll no", "Batch", "Guardian", "Status"]}>
          {students.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{s.user.name}</p>
                <p className="text-sm text-slate-500">{s.user.email}</p>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">{s.admissionNo}</td>
              <td className="px-4 py-3 text-slate-600">{s.batches.map((b) => titleOf.get(b.batchId)).filter(Boolean).join("; ") || "—"}</td>
              <td className="px-4 py-3 text-slate-600">
                {s.guardianName ?? "—"}
                {s.guardianPhone ? <span className="block text-sm text-slate-500">{s.guardianPhone}</span> : null}
              </td>
              <td className="px-4 py-3">
                <Badge tone={studentStatusTone(s.user.status, s.exitReason)}>
                  {studentStatusLabel(s.user.status, s.exitReason)}
                </Badge>
              </td>
            </tr>
          ))}
          {students.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">
                {query ? `No students match "${query}".` : "No students yet."}
              </td>
            </tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
