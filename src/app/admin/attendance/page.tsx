import { ImportPanel } from "@/components/import-panel";
import { connection } from "next/server";
import { AddPanel } from "@/components/add-panel";
import { attendanceOfBatch, classList } from "@/lib/batches";
import { requireUser } from "@/lib/guard";
import { Card, CardHeader, HeaderActions, PageHeader } from "@/components/ui";
import { AttendanceTable } from "@/components/attendance-table";
import { DownloadForm } from "@/components/download-form";
import { dateInputValue, parseDateInput } from "@/lib/utils";

export const instant = false;

async function getData(batchParam: string | undefined, courseParam: string | undefined, dateValue: string, teacherUserId?: string) {
  await connection();
  const date = parseDateInput(dateValue);
  const classes = await classList(teacherUserId);
  // An old link with ?course= opens the first running batch of that course.
  const chosen = classes.find((c) => c.id === batchParam) ?? classes.find((c) => c.courseId === courseParam && !c.completed) ?? classes.find((c) => !c.completed) ?? classes[0];
  const { students, status } = chosen ? await attendanceOfBatch({ id: chosen.id, courseId: chosen.courseId }, date) : { students: [], status: {} };
  return { classes, batchId: chosen?.id ?? "", courseId: chosen?.courseId ?? "", students, statusMap: status };
}

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ batch?: string; course?: string; date?: string; saved?: string; error?: string }>;
}) {
  // Default date uses new Date(), so defer this page to request time first.
  await connection();
  await requireUser("ADMIN", "attendance");
  const sp = await searchParams;
  const dateValue = sp.date ?? dateInputValue();
  const { classes, batchId, courseId, students, statusMap } = await getData(sp.batch, sp.course, dateValue);
  const courses = [...new Map(classes.map((c) => [c.courseId, { id: c.courseId, title: c.courseTitle }])).values()];

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Mark and review attendance by class" action={<HeaderActions><AddPanel title="Download attendance" subtitle="One day or a whole month" label="Download" icon="download">
        <div className="p-5">
          <DownloadForm
            action="/api/export/attendance"
            fields={[
              {
                kind: "select",
                name: "course",
                label: "Class",
                defaultValue: classes.filter((k) => k.courseId === courseId).length > 1 ? batchId : courseId,
                // A course with more batches: the whole course, or one batch.
                options: courses.flatMap((c) => {
                  const own = classes.filter((k) => k.courseId === c.id);
                  return own.length > 1
                    ? [{ value: c.id, label: `${c.title}, all batches` }, ...own.map((k) => ({ value: k.id, label: k.title }))]
                    : [{ value: c.id, label: c.title }];
                }),
              },
              {
                kind: "select",
                name: "range",
                label: "Range",
                defaultValue: "day",
                options: [
                  { value: "day", label: "Day (single date)" },
                  { value: "month", label: "Monthly" },
                ],
              },
              { kind: "date", name: "date", label: "Date", defaultValue: dateValue },
              {
                kind: "month",
                name: "month",
                label: "Month",
                defaultValue: dateValue.slice(0, 7),
              },
            ]}
          />
        </div>
        </AddPanel><ImportPanel kind="attendance" /></HeaderActions>} />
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
        basePath="/admin/attendance"
        justSaved={sp.saved === "1"}
      />
    </div>
  );
}
