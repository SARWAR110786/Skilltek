import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getExportAuth, csvResponse, pdfResponse, type Cell } from "@/lib/export";
import { studentStatusLabel } from "@/lib/student-status";
import { teacherScope } from "@/lib/batches";

export async function GET(req: NextRequest) {
  const user = await getExportAuth("students");
  if (!user) return new Response("Unauthorized", { status: 401 });

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "pdf" ? "pdf" : "csv";
  const courseParam = sp.get("course") ?? "";

  let where: Record<string, unknown> = {};
  if (user.role === "TEACHER") {
    // Only the students of the teacher's own batches, never the rest of a course.
    const scope = await teacherScope(user.id);
    if (courseParam && !scope.courseIds.includes(courseParam)) {
      return new Response("Forbidden", { status: 403 });
    }
    const batchIds = scope.batches.filter((b) => !courseParam || b.courseId === courseParam).map((b) => b.id);
    where = { batches: { some: { batchId: { in: batchIds.length ? batchIds : ["__none__"] }, leftAt: null } } };
  } else if (courseParam) {
    where = { courseId: courseParam };
  }

  const students = await prisma.student.findMany({
    where,
    orderBy: { admissionNo: "asc" },
    include: {
      user: true,
      course: { include: { teacher: { include: { user: true } } } },
    },
  });

  const headers = [
    "Roll No",
    "Name",
    "Email",
    "Course",
    "Teacher",
    "Guardian",
    "Guardian Phone",
    "Gender",
    "Status",
  ];
  const rows: Cell[][] = students.map((s) => [
    s.admissionNo,
    s.user.name,
    s.user.email,
    s.course?.title ?? "",
    s.course?.teacher?.user.name ?? "",
    s.guardianName ?? "",
    s.guardianPhone ?? "",
    s.gender ?? "",
    studentStatusLabel(s.user.status, s.exitReason),
  ]);

  const courseTitle = courseParam
    ? (await prisma.course.findUnique({ where: { id: courseParam }, select: { title: true } }))?.title ?? ""
    : "";
  const subtitle = `${courseTitle || "All courses"} · ${students.length} student${students.length === 1 ? "" : "s"}`;
  const fileName = courseTitle ? `students-${slug(courseTitle)}` : "students";
  return format === "pdf"
    ? pdfResponse(fileName, { title: "Students", subtitle, headers, rows })
    : csvResponse(fileName, [headers, ...rows]);
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}
