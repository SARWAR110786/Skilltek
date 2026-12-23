import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guard";
import { Card, CardHeader, PageHeader, Badge, Table } from "@/components/ui";
import { formatCurrency } from "@/lib/utils";
import { CHALLAN_STATUS_META, monthName } from "@/lib/challan";

async function getData(userId: string) {
  await connection();
  const student = await prisma.student.findUnique({
    where: { userId },
    include: { course: { select: { title: true } } },
  });
  if (!student) return { student: null, challans: [] };
  const challans = await prisma.challan.findMany({
    where: { studentId: student.id },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });
  return { student, challans };
}

export default async function StudentChallansPage() {
  const user = await requireUser("STUDENT");
  const { student, challans } = await getData(user.id);

  if (!student) {
    return (
      <Card>
        <p className="p-10 text-center text-base text-slate-500">
          Your student profile is not set up yet. Please contact the administration.
        </p>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title="Fees"
        subtitle={`${student.admissionNo}, ${student.course?.title ?? "No course assigned"}`}
      />

      <Card>
        <CardHeader title="Your fee slips" />
        <Table head={["Particulars", "Amount", "Status", "Actions"]}>
              {challans.map((c) => {
                const meta = CHALLAN_STATUS_META[c.status];
                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{c.title}</p>
                      {c.feeMonth != null && c.feeYear != null && <p className="text-sm text-slate-500">{monthName(c.feeMonth - 1)} {c.feeYear}</p>}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {formatCurrency(c.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={`/api/challan/${c.id}/pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-row"
                      >
                        Download
                      </a>
                    </td>
                  </tr>
                );
              })}
              {challans.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-base text-slate-500">
                    No fee challans issued yet.
                  </td>
                </tr>
              )}
        </Table>
      </Card>
    </div>
  );
}
