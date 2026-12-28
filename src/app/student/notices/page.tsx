import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudentProfile, requireUser } from "@/lib/guard";
import { noticesFor, studentScope } from "@/lib/batches";
import { Badge, Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

async function getNotices(studentId: string | null) {
  await connection();
  // Notices for everyone, and those for the student's own batches.
  const batchIds = studentId ? (await studentScope(studentId)).batchIds : [];
  return prisma.notice.findMany({
    where: noticesFor("STUDENTS", batchIds),
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  });
}

export default async function StudentNoticesPage() {
  const user = await requireUser("STUDENT");
  const student = await getStudentProfile(user.id);
  const notices = await getNotices(student?.id ?? null);

  return (
    <div>
      <PageHeader title="Notices" subtitle={`${notices.length} announcement${notices.length === 1 ? "" : "s"}`} />
      <div className="space-y-3">
        {notices.map((n) => (
          <Card key={n.id}>
            <div className="flex flex-col items-start justify-between gap-x-4 gap-y-2 p-5 sm:flex-row">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">{n.title}</h2>
                  {n.pinned && <Badge tone="amber">Pinned</Badge>}
                  <Badge tone="brand">{n.target === "ALL" ? "Everyone" : "Students"}</Badge>
                </div>
                <p className="mt-1 whitespace-pre-line text-base text-slate-600">{n.body}</p>
              </div>
              <span className="shrink-0 text-sm text-slate-500">{formatDateTime(n.createdAt)}</span>
            </div>
          </Card>
        ))}
        {notices.length === 0 && (
          <Card><p className="p-10 text-center text-base text-slate-500">No notices yet.</p></Card>
        )}
      </div>
    </div>
  );
}
