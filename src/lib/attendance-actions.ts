"use server";


import { guard } from "@/lib/safe-action";
import { recorded, attendanceSaved } from "@/lib/activity";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { lockedTransaction, prisma } from "@/lib/prisma";
import { onDay } from "@/lib/batches";
import { sessionFor } from "@/lib/auth";
import { parseDateInput, todayStart } from "@/lib/utils";

async function saveAttendance__impl(formData: FormData) {
  const user = await sessionFor("attendance");
  if (!user || (user.role !== "ADMIN" && user.role !== "TEACHER")) {
    redirect("/login");
  }

  const dateStr = String(formData.get("date") ?? "").trim();
  // Only same-site relative paths are accepted, so the form can't be used as
  // an open redirect to another website.
  const rawBack = String(formData.get("back") ?? "").trim();
  const home = user.role === "ADMIN" ? "/admin/attendance" : "/teacher/attendance";
  const back =
    rawBack.startsWith("/") && !rawBack.startsWith("//") && !rawBack.includes("\\")
      ? rawBack
      : home;

  if (!dateStr) {
    redirect(back);
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    redirect(back);
  }
  const selected = parseDateInput(dateStr);
  if (selected > todayStart()) {
    const target = back;
    const sep = target.includes("?") ? "&" : "?";
    redirect(`${target}${sep}error=future`);
  }

  const date = selected;

  const toSave: { studentId: string; status: "PRESENT" | "ABSENT" }[] = [];
  const toClear: string[] = [];

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("status_")) continue;
    const studentId = key.slice("status_".length);
    const status = String(value);
    if (status === "PRESENT" || status === "ABSENT") {
      toSave.push({ studentId, status });
    } else {
      toClear.push(studentId);
    }
  }

  // The batch being marked. Students must have been in it on that day; a teacher must teach it.
  const batchId = String(formData.get("batchId") ?? "").trim();
  const batch = batchId ? await prisma.batch.findUnique({ where: { id: batchId }, select: { id: true, courseId: true, status: true, course: { select: { teacher: { select: { userId: true } } } }, teachers: { where: { toDate: null }, select: { teacher: { select: { userId: true } } } } } }) : null;
  if (!batch) redirect(back);
  if (batch.status === "COMPLETED") redirect(`${back}${back.includes("?") ? "&" : "?"}error=completed`);
  if (user.role === "TEACHER") {
    // Only the batch's teacher now; a batch given to someone else is closed to the old teacher.
    const theirs = batch.teachers.some((t) => t.teacher.userId === user.id);
    if (!theirs) redirect("/teacher/attendance");
  }
  const submittedIds = Array.from(new Set([...toSave.map((entry) => entry.studentId), ...toClear]));
  // Temporarily inactive students still have attendance; only students who left (dropout, passout) do not.
  const members = submittedIds.length
    ? await prisma.batchStudent.findMany({ where: { batchId: batch.id, studentId: { in: submittedIds }, ...onDay(date), student: { exitReason: null } }, select: { studentId: true, student: { select: { courseId: true } } } })
    : [];
  const allowed = new Map(members.map((m) => [m.studentId, m.student.courseId === batch.courseId]));
  const saves = toSave.filter((e) => allowed.has(e.studentId));
  const clears = toClear.filter((id) => allowed.has(id));

  if (saves.length || clears.length) {
    await lockedTransaction(async (tx) => {
      // One save at a time per batch, so two people marking together cannot make two rows.
      await tx.$queryRaw`select id from public."Batch" where id = ${batch.id} for update`;
      const ids = [...saves.map((e) => e.studentId), ...clears];
      const rows = await tx.attendance.findMany({ where: { studentId: { in: ids }, date, OR: [{ batchId: batch.id }, { batchId: null }] } });
      // The row of this batch; for the student's own course also an old row without a batch.
      const rowOf = (studentId: string) => rows.find((r) => r.studentId === studentId && r.batchId === batch.id) ?? (allowed.get(studentId) ? rows.find((r) => r.studentId === studentId && r.batchId === null) : undefined);
      for (const { studentId, status } of saves) {
        const row = rowOf(studentId);
        if (row) await tx.attendance.update({ where: { id: row.id }, data: { status, markedById: user.id, batchId: batch.id } });
        else await tx.attendance.create({ data: { studentId, date, status, markedById: user.id, batchId: batch.id } });
      }
      const gone = clears.map(rowOf).filter((r) => r !== undefined).map((r) => r!.id);
      if (gone.length) await tx.attendance.deleteMany({ where: { id: { in: gone } } });
    });
  }

  revalidatePath("/admin/attendance");
  revalidatePath("/admin");
  revalidatePath("/teacher/attendance");
  revalidatePath("/teacher");
  revalidatePath("/student/attendance");
  revalidatePath("/student");

  const target = back;
  const sep = target.includes("?") ? "&" : "?";
  redirect(`${target}${sep}saved=1`);
}

// Friendly errors instead of the crash page (see lib/safe-action.ts).
export async function saveAttendance(...args: Parameters<typeof saveAttendance__impl>) {
  return guard(() => recorded(attendanceSaved, args[0], () => saveAttendance__impl(...args)));
}
