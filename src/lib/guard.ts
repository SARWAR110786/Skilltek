import { redirect } from "next/navigation";
import { forArea, getSession, type SessionUser, type Role } from "@/lib/auth";
import type { AreaKey } from "@/lib/staff-areas";
import { prisma } from "@/lib/prisma";
import { teacherScope } from "@/lib/batches";

/**
 * Who may be here. For the office also say which area it is, and `true` when something is deleted: a staff login gets in
 * only with that area. Without an area the page is for the owner only.
 */
export async function requireUser(role: Role, area?: AreaKey, deleting = false): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/login");
  const as = area ? forArea(user, area, deleting) : user;
  if (as.role === role) return as;
  if (role === "ADMIN" && user.role === "STAFF") redirect(area && deleting && user.areas?.includes(area) ? "/admin?no=delete" : "/admin?no=page");
  redirect("/login");
}

/** The owner or any staff login. Only for things that show nothing of the institute, like the menu. */
export async function requireOffice(): Promise<SessionUser> {
  const user = await getSession();
  if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) redirect("/login");
  return user;
}

/**
 * The teacher and what they may open. Access comes only from the batches given to them now:
 * courses are the courses of those batches, batchIds the batches themselves.
 */
export async function getTeacherProfile(userId: string) {
  const [teacher, scope] = await Promise.all([prisma.teacher.findUnique({ where: { userId } }), teacherScope(userId)]);
  if (!teacher) return null;
  return { ...teacher, courses: scope.courseIds.map((id) => ({ id })), batchIds: scope.batchIds, scope: { ...scope, teacherId: teacher.id } };
}

export async function getStudentProfile(userId: string) {
  return prisma.student.findUnique({
    where: { userId },
    include: { course: { include: { teacher: { include: { user: true } } } } },
  });
}
