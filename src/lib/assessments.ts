import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import type { Prisma } from "@/generated/prisma/client";
import { OPEN_COURSE, scopeStudentIds, sees, teacherScope } from "@/lib/batches";
import { classOptions, readClass } from "@/lib/work-class";

export const ASSESSMENT_TYPES = [
  "Written Paper",
  "Verbal / Oral",
  "Practical",
  "Presentation",
  "Class Test",
  "Other",
] as const;

export const MARK_STATUS_LABEL = {
  MARKED: "Marked",
  ABSENT: "Absent",
  NOT_SUBMITTED: "Not submitted",
} as const;

/** Base path of the assessments pages for this role. */
export function assessmentsPath(role: "ADMIN" | "TEACHER") {
  return role === "ADMIN" ? "/admin/assessments" : "/teacher/assessments";
}

/**
 * Courses this user may manage assessments for: every course for an admin,
 * only their own courses for a teacher. Returns null for anyone else.
 */
export async function manageableCourses(user: SessionUser | null) {
  if (!user) return null;
  if (user.role === "ADMIN") {
    return prisma.course.findMany({ where: OPEN_COURSE, orderBy: { title: "asc" }, select: { id: true, title: true } });
  }
  if (user.role === "TEACHER") {
    // The courses of the teacher's batches.
    const { courseIds } = await teacherScope(user.id);
    return prisma.course.findMany({
      where: { id: { in: courseIds } },
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    });
  }
  return null;
}

type TeacherScope = Awaited<ReturnType<typeof teacherScope>>;
export type AssessmentAccess = { admin: true; userId: string; scope: null } | { admin: false; userId: string; scope: TeacherScope };
type Paper = { batchId: string | null; courseId: string; createdById?: string | null };

/** Who may do what with assessments: the office everything, a teacher their batches. */
export async function assessmentAccess(user: SessionUser | null): Promise<AssessmentAccess | null> {
  if (!user) return null;
  if (user.role === "ADMIN") return { admin: true, userId: user.id, scope: null };
  if (user.role === "TEACHER") return { admin: false, userId: user.id, scope: await teacherScope(user.id) };
  return null;
}

export function opensAssessment(acc: AssessmentAccess, a: Paper) {
  return acc.admin || sees(acc.scope, a);
}

/** Changing the title, total or date: the office, the teacher of the batch, or the teacher who made one for all batches. */
export function editsAssessment(acc: AssessmentAccess, a: Paper) {
  if (acc.admin) return true;
  if (a.batchId) return acc.scope.batchIds.includes(a.batchId);
  return acc.scope.courseIds.includes(a.courseId) && a.createdById === acc.userId;
}

/**
 * The students on the marks sheet. For all batches: the course's students as before (current ones, plus anyone
 * already marked). For one batch: its students now, plus anyone already marked. A teacher sees only their own.
 */
export async function sheetWhere(acc: AssessmentAccess, a: Paper, markedIds: string[]): Promise<Prisma.StudentWhereInput> {
  const base: Prisma.StudentWhereInput = a.batchId
    ? { batches: { some: { batchId: a.batchId } }, OR: [{ exitReason: null, batches: { some: { batchId: a.batchId, leftAt: null } } }, { id: { in: markedIds } }] }
    : { courseId: a.courseId, OR: [{ exitReason: null }, { id: { in: markedIds } }] };
  if (acc.admin || a.batchId) return base;
  return { AND: [base, { id: { in: await scopeStudentIds(acc.scope, a.courseId) } }] };
}

/** Class choices on the create form. The office: a course for all its batches, or one batch. A teacher: their batches. */
export async function assessmentClasses(acc: AssessmentAccess) {
  if (!acc.admin) return classOptions(acc.scope.batches);
  const batches = await prisma.batch.findMany({ where: { status: "ACTIVE" }, orderBy: [{ course: { title: "asc" } }, { createdAt: "asc" }], select: { id: true, name: true, courseId: true, course: { select: { title: true, _count: { select: { batches: true } } } } } });
  const out: { value: string; label: string }[] = [];
  for (const b of batches) {
    if (!out.some((o) => o.value === `all:${b.courseId}`)) out.push({ value: `all:${b.courseId}`, label: b.course._count.batches > 1 ? `${b.course.title}, all batches` : b.course.title });
    if (b.course._count.batches > 1) out.push({ value: b.id, label: `${b.course.title}, ${b.name}` });
  }
  return out;
}

/** The chosen class on the server, or null if this user may not use it. */
export async function readAssessmentClass(acc: AssessmentAccess, value: string, current?: Paper): Promise<{ courseId: string; batchId: string | null } | null> {
  if (!acc.admin) return readClass(value, acc.scope, current ? { batchId: current.batchId, courseId: current.courseId, courseTitle: "" } : undefined);
  if (value.startsWith("all:")) {
    const courseId = value.slice(4);
    return (await prisma.course.count({ where: { id: courseId } })) ? { courseId, batchId: null } : null;
  }
  const b = await prisma.batch.findUnique({ where: { id: value }, select: { id: true, courseId: true, status: true } });
  return b && (b.status === "ACTIVE" || b.id === current?.batchId) ? { courseId: b.courseId, batchId: b.id } : null;
}

export function percentOf(marks: number | null | undefined, total: number) {
  if (marks == null || total <= 0) return null;
  return Math.round((marks / total) * 1000) / 10;
}
