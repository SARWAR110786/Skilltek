import { Trash2 } from "lucide-react";
import { connection } from "next/server";
import { CardTabs } from "@/components/card-tabs";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { Alert, Button, Card, Input, PageHeader, Table } from "@/components/ui";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { removeCards } from "../actions";

type Search = Partial<Record<"issued" | "deleted" | "q", string>>;
const people = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;

export default async function IssuedPage({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const [, sp] = await Promise.all([requireUser("ADMIN", "cards"), searchParams]), q = (sp.q ?? "").trim().slice(0, 80);
  const rows = await prisma.issuedCard.findMany({
    where: q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { student: { admissionNo: { contains: q, mode: "insensitive" } } }, { student: { user: { name: { contains: q, mode: "insensitive" } } } }] } : undefined,
    select: { id: true, title: true, date: true, batch: true, certificate: true, student: { select: { admissionNo: true, user: { select: { name: true } } } } }, orderBy: [{ createdAt: "desc" }, { student: { admissionNo: "asc" } }], take: 3000,
  });
  const batches = [...Map.groupBy(rows, (r) => r.batch).values()], done = sp.issued ? batches.find((b) => b[0].batch === sp.issued) : undefined;
  return (
    <div>
      <CardTabs path="/admin/cards/issued" />
      <PageHeader title="Issued" subtitle="Students see these in their own portal and can download them" />
      {done && <Alert tone="success"><span>{done[0].title} issued to {people(done.length)}. <a href={`/api/cards/pdf?batch=${done[0].batch}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">Open the PDF to print</a></span></Alert>}
      {sp.deleted && <Alert tone="success">Deleted.</Alert>}
      <form method="get" className="mb-4 flex max-w-xl gap-2"><Input name="q" type="search" defaultValue={q} aria-label="Search" placeholder="Student, roll number or title" /><Button type="submit" variant="secondary">Search</Button></form>
      <div className="space-y-4">
        {batches.map((b) => {
          const one = b.length === 1 ? b[0] : null, head = b[0];
          return (
            <Card key={head.batch}>
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                <div className="min-w-0"><h2 className="text-lg font-semibold text-slate-900">{head.title}</h2><p className="text-slate-600">{one ? `${one.student.user.name}, ${one.student.admissionNo}` : people(b.length)}, {formatDate(head.date)}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  {(one || !q) && <a href={`/api/cards/pdf?${q ? `id=${head.id}` : `batch=${head.batch}`}`} target="_blank" rel="noreferrer" className="btn-row" aria-label={`Open the PDF of ${head.title}, ${one ? one.student.user.name : people(b.length)}`}>{one ? "Open PDF" : "Open PDF for all"}</a>}
                  {!q && <MoreMenu compact title={`More for ${head.title}, ${one ? one.student.user.name : people(b.length)}`}><ConfirmDelete action={removeCards} triggerClassName="danger" message={`Delete ${head.title} for ${one ? one.student.user.name : people(b.length)}? It also goes away from the student portal.`} fields={<input type="hidden" name="batch" value={head.batch} />}><Trash2 aria-hidden="true" /> Delete</ConfirmDelete></MoreMenu>}
                </div>
              </div>
              {(!one || q) && (
                <details open={Boolean(q)} className="border-t border-slate-200">
                  <summary className="flex min-h-11 cursor-pointer items-center px-5 font-semibold text-brand-700">See the students</summary>
                  <Table head={["Student", "Roll number", "Actions"]} main={0}>
                    {b.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-900">{r.student.user.name}</td>
                        <td className="px-4 py-3">{r.student.admissionNo}</td>
                        <td className="px-4 py-3"><div className="row-actions"><a href={`/api/cards/pdf?id=${r.id}`} target="_blank" rel="noreferrer" className="btn-row" aria-label={`Open the PDF for ${r.student.user.name}`}>Open PDF</a><MoreMenu compact title={`More for ${r.student.user.name}`}><ConfirmDelete action={removeCards} triggerClassName="danger" message={`Delete ${r.title} for ${r.student.user.name}? It also goes away from the student portal.`} fields={<input type="hidden" name="id" value={r.id} />}><Trash2 aria-hidden="true" /> Delete</ConfirmDelete></MoreMenu></div></td>
                      </tr>
                    ))}
                  </Table>
                </details>
              )}
            </Card>
          );
        })}
        {!batches.length && <Card className="px-5 py-12 text-center text-slate-600">{q ? "Nothing found." : "Nothing issued yet. Choose Cards or Certificates above to start."}</Card>}
      </div>
    </div>
  );
}
