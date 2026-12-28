"use server";


import { guard } from "@/lib/safe-action";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, getStudentProfile } from "@/lib/guard";
import { sees, studentWork } from "@/lib/batches";
import { cleanLink } from "@/lib/links";
import { readUploadedFiles } from "@/lib/uploads";


async function submitAssignment__impl(formData: FormData) {
  const user = await requireUser("STUDENT");
  const student = await getStudentProfile(user.id);
  const assignmentId = String(formData.get("assignmentId") ?? "");
  if (!student || !assignmentId) redirect("/student/assignments");

  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
  if (!assignment || assignment.status !== "ASSIGNED" || !sees(await studentWork(student), assignment)) {
    redirect("/student/assignments");
  }

  const note = String(formData.get("note") ?? "").trim().slice(0, 5000);
  const upload = await readUploadedFiles(formData);
  if (!upload.ok) redirect(`/student/assignments/${assignmentId}?error=${upload.error}`);
  const files = upload.files;
  const typed = String(formData.get("link") ?? "").trim(), link = typed ? cleanLink(typed) : null;
  if (typed && !link) redirect(`/student/assignments/${assignmentId}?error=link`);
  if (!link && !files.length) redirect(`/student/assignments/${assignmentId}?error=nothing`);

  const existing = await prisma.assignmentSubmission.findUnique({
    where: { assignmentId_studentId: { assignmentId, studentId: student.id } },
  });

  if (existing) {
    // Students can submit only once. After submitting, they cannot update it.
    redirect(`/student/assignments/${assignmentId}`);
  }

  try {
    await prisma.assignmentSubmission.create({
      data: {
        assignmentId,
        studentId: student.id,
        note: [link, note].filter(Boolean).join("\n") || null,
        files: files.length ? { create: files } : undefined,
      },
    });
  } catch (error) {
    // Double submit (two tabs / double-click): keep the first submission.
    if ((error as { code?: string })?.code !== "P2002") throw error;
  }

  revalidatePath("/student/assignments");
  redirect(`/student/assignments/${assignmentId}?submitted=1`);
}

// Friendly errors instead of the crash page (see lib/safe-action.ts).
export async function submitAssignment(...args: Parameters<typeof submitAssignment__impl>) {
  return guard(() => submitAssignment__impl(...args));
}
