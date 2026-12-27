import { connection } from "next/server";
import { CardTabs } from "@/components/card-tabs";
import { Alert, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { Photos } from "./Photos";

export default async function PhotosPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  await connection();
  const [, sp] = await Promise.all([requireUser("ADMIN", "cards"), searchParams]);
  const students = await prisma.student.findMany({ select: { id: true, admissionNo: true, user: { select: { name: true } }, course: { select: { title: true } }, photo: { select: { updatedAt: true } } }, orderBy: { admissionNo: "asc" } });
  return (
    <div>
      <CardTabs path="/admin/cards/photos" />
      <PageHeader title="Student photos" subtitle="Used on cards and certificates" />
      {sp.deleted && <Alert tone="success">Photo deleted.</Alert>}
      <Photos students={students.map((s) => ({ id: s.id, name: s.user.name, roll: s.admissionNo, course: s.course?.title ?? "", photo: s.photo ? `/api/student-photo/${s.id}?v=${s.photo.updatedAt.getTime()}` : null }))} />
    </div>
  );
}
