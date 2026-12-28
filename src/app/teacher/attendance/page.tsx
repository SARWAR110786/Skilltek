import { connection } from "next/server";
import { attendanceOfBatch, classList } from "@/lib/batches";
import { requireUser } from "@/lib/guard";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { AttendanceTable } from "@/components/attendance-table";
import { dateInputValue, parseDateInput } from "@/lib/utils";

async function getData(batchParam: string | undefined, courseParam: string | undefined, dateValue: string, teacherUserId?: string) {
  await connection();
  const date = parseDateInput(dateValue);
  const classes = await classList(teacherUserId);
  // An old link with ?course= opens the first running batch of that course.
  const chosen = classes.find((c) => c.id === batchParam) ?? classes.find((c) => c.courseId === courseParam && !c.completed) ?? classes.find((c) => !c.completed) ?? classes[0];
  const { students, status } = chosen ? await attendanceOfBatch({ id: chosen.id, courseId: chosen.courseId }, date) : { students: [], status: {} };
  return { classes, batchId: chosen?.id ?? "", courseId: chosen?.courseId ?? "", students, statusMap: status };
}

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ batch?: string; course?: string; date?: string; saved?: string; error?: string }>;
}) {
  // Default date uses new Date(), so defer this page to request time first.
  await connection();
  const user = await requireUser("TEACHER");
  const sp = await searchParams;
  const dateValue = sp.date ?? dateInputValue();
  const { classes, batchId, students, statusMap } = await getData(sp.batch, sp.course, dateValue, user.id);

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Mark attendance for your classes" />
      {sp.error === "completed" && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-base text-red-700">
          This batch is completed. Its attendance cannot be changed.
        </div>
      )}
      {(sp.error === "future" || (sp as any).future) && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-base text-red-700">
          Attendance cannot be marked for future dates.
        </div>
      )}

      <AttendanceTable
        key={`${batchId}-${dateValue}`}
        classes={classes}
        batchId={batchId}
        dateValue={dateValue}
        students={students}
        statusMap={statusMap}
        basePath="/teacher/attendance"
        justSaved={sp.saved === "1"}
      />
    </div>
  );
}
