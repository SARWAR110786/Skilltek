import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getExportAuth, csvResponse, pdfResponse, type Cell } from "@/lib/export";
import { dateInputValue, parseDateInput, percent } from "@/lib/utils";
import { firstBatchOf, teacherScope } from "@/lib/batches";

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function GET(req: NextRequest) {
  const user = await getExportAuth("attendance");
  if (!user) return new Response("Unauthorized", { status: 401 });

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "pdf" ? "pdf" : "csv";
  // ?course= a batch id (one batch) or a course id (the whole course, as before batches).
  const pick = sp.get("batch") || sp.get("course") || "";
  if (!pick) return new Response("Missing course", { status: 400 });

  let batch = await prisma.batch.findUnique({ where: { id: pick }, select: { id: true, name: true, courseId: true, course: { select: { title: true } } } });
  const course = batch ? { id: batch.courseId, title: batch.course.title } : await prisma.course.findUnique({ where: { id: pick }, select: { id: true, title: true } });
  if (!course) return new Response("Course not found", { status: 404 });

  if (user.role === "TEACHER") {
    // A teacher downloads only their own batches. A course with one batch means that batch.
    const scope = await teacherScope(user.id);
    if (!batch) {
      const all = await prisma.batch.findMany({ where: { courseId: course.id }, select: { id: true, name: true, courseId: true, course: { select: { title: true } } } });
      batch = all.length === 1 ? all[0] : null;
    }
    if (!batch || !scope.batchIds.includes(batch.id)) return new Response("Forbidden", { status: 403 });
  }

  const range = sp.get("range") === "month" ? "month" : "day";
  const monthValue = sp.get("month") ?? dateInputValue().slice(0, 7);
  const [y, m] = monthValue.split("-").map(Number);
  const dateValue = sp.get("date") ?? dateInputValue();
  const from = range === "month" ? new Date(y || 1970, (m || 1) - 1, 1) : parseDateInput(dateValue);
  const until = range === "month" ? new Date(y || 1970, m || 1, 1) : new Date(from.getTime() + 86_400_000);

  // Whole course: its students, as before. One batch: who was in it during the period.
  const students = batch
    ? await prisma.student.findMany({
        where: { batches: { some: { batchId: batch.id, joinedAt: { lt: until }, OR: [{ leftAt: null }, { leftAt: { gt: from } }] } } },
        orderBy: { admissionNo: "asc" },
        include: { user: true },
      })
    : await prisma.student.findMany({ where: { courseId: course.id }, orderBy: { admissionNo: "asc" }, include: { user: true } });
  const ids = students.map((s) => s.id);
  const own = new Set(students.filter((s) => s.courseId === course.id).map((s) => s.id));
  // For a batch: its own rows, and rows from before batches of students of this course.
  // Old rows (no batch) are the course's first batch's rows.
  const first = batch ? await firstBatchOf(course.id) : null;
  const inScope = <T extends { studentId: string; batchId: string | null }>(rows: T[]) =>
    batch ? rows.filter((r) => r.batchId === batch!.id || (r.batchId === null && own.has(r.studentId) && first === batch!.id)) : rows;
  // Whole course: rows from before batches and rows of this course's batches (not another course's).
  const bOnly = batch ? { OR: [{ batchId: batch.id }, { batchId: null }] } : { OR: [{ batchId: null }, { batch: { courseId: course.id } }] };

  const title = `Attendance — ${course.title}${batch && batch.name !== "Main batch" ? `, ${batch.name}` : ""}`;

  let headers: string[];
  let rows: Cell[][];
  let periodLabel: string;
  let filePeriod: string;

  if (range === "month") {
    const start = from;
    const end = until;

    const records = inScope(await prisma.attendance.findMany({
      where: { studentId: { in: ids }, date: { gte: start, lt: end }, ...bOnly },
    }));

    const counts = new Map<string, { present: number; absent: number }>();
    for (const r of records) {
      const entry = counts.get(r.studentId) ?? { present: 0, absent: 0 };
      if (r.status === "PRESENT") entry.present += 1;
      else if (r.status === "ABSENT") entry.absent += 1;
      counts.set(r.studentId, entry);
    }

    headers = ["Roll No", "Name", "Present", "Absent", "Total", "%"];
    rows = students.map((s) => {
      const c = counts.get(s.id) ?? { present: 0, absent: 0 };
      const total = c.present + c.absent;
      return [
        s.admissionNo,
        s.user.name,
        c.present,
        c.absent,
        total,
        `${percent(c.present, total)}%`,
      ];
    });

    periodLabel = start.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    filePeriod = monthValue;
  } else {
    const day = from;
    const records = inScope(await prisma.attendance.findMany({
      where: { studentId: { in: ids }, date: day, ...bOnly },
      orderBy: { batchId: { sort: "asc", nulls: "first" } },
    }));
    // The batch's own row wins over an old row on the same day.
    const statusMap = Object.fromEntries(records.map((r) => [r.studentId, r.status]));

    headers = ["Roll No", "Name", "Status"];
    rows = students.map((s) => [s.admissionNo, s.user.name, statusMap[s.id] ?? "Not marked"]);

    periodLabel = day.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    filePeriod = dateValue;
  }

  const subtitle = `${periodLabel} · ${students.length} student${students.length === 1 ? "" : "s"}`;
  const filename = `attendance-${slug(course.title)}-${filePeriod}`;

  return format === "pdf"
    ? pdfResponse(filename, { title, subtitle, headers, rows })
    : csvResponse(filename, [headers, ...rows]);
}
