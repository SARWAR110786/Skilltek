import { FileText, Trash2 } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { AddPanel } from "@/components/add-panel";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { FinanceTabs } from "@/components/finance-tabs";
import { Alert, Card, CardHeader, HeaderActions, PageHeader, Table } from "@/components/ui";
import { requireUser } from "@/lib/guard";
import { LETTER_KINDS, type Details, type LetterKind } from "@/lib/letters";
import { prisma } from "@/lib/prisma";
import { dateInputValue, formatDate } from "@/lib/utils";
import { deleteLetter } from "./actions";
import { LetterForm, type Person } from "./LetterForm";
import { LetterheadForm } from "./LetterheadForm";

const ERRORS: Record<string, string> = {
  required: "Please fill in the name, the letter and who signs it.",
  person: "This person was not found. Please choose again.",
  bigfile: "This file is too big. It can have 4 MB at most.",
  letterhead: "This letterhead could not be used. Please choose one page as PDF (without a password), JPG or PNG.",
  nofile: "Please choose your letterhead file first.",
};

type Search = Partial<Record<"edit" | "error" | "saved" | "deleted" | "letterhead" | "letterheadSaved", string>>;

export default async function LettersPage({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const [user, sp] = await Promise.all([requireUser("ADMIN", "money"), searchParams]);
  const [letters, staff, teachers, setting, own] = await Promise.all([
    prisma.letter.findMany({ orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    prisma.staff.findMany({ orderBy: { name: "asc" }, include: { teacher: { select: { joiningDate: true, user: { select: { name: true } } } } } }),
    prisma.teacher.findMany({ where: { staff: null }, select: { id: true, joiningDate: true, user: { select: { name: true } } } }),
    prisma.setting.findFirst({ select: { instituteName: true } }),
    prisma.letterhead.findFirst({ select: { fileName: true, useOwn: true, topCm: true, bottomCm: true } }),
  ]);
  const people: Person[] = [...staff.map((s) => ({ id: s.id, name: s.teacher?.user.name ?? s.name, job: s.job || (s.teacherId ? "Teacher" : ""), salary: s.payFixed, joined: s.joiningDate ?? s.teacher?.joiningDate ? dateInputValue((s.joiningDate ?? s.teacher?.joiningDate)!) : "" })),
    // Teachers whose pay is not set yet
    ...teachers.map((t) => ({ id: `t:${t.id}`, name: t.user.name, job: "Teacher", salary: null, joined: t.joiningDate ? dateInputValue(t.joiningDate) : "" }))].sort((a, b) => a.name.localeCompare(b.name));
  const error = sp.error ? ERRORS[sp.error] : undefined;
  const editing = sp.edit ? letters.find((l) => l.id === sp.edit) : undefined;
  const done = sp.saved ? letters.find((l) => l.id === sp.saved) : undefined;
  const form = { people, institute: setting?.instituteName ?? "", today: dateInputValue(), signer: { name: letters[0]?.signName ?? user.name, job: letters[0]?.signJob ?? "" } };

  return (
    <div>
      <FinanceTabs active="letters" />
      <PageHeader
        title="Employee letters"
        subtitle="Offer, appointment, experience and warning letters on your letterhead"
        action={
          <HeaderActions primary={<AddPanel title="Write a letter" label="New letter" id="add" open={Boolean(error && !editing && !sp.letterhead)} notice={error && !editing && <Alert tone="error">{error}</Alert>}>
              <LetterForm key={letters.length} {...form} />
            </AddPanel>}>
            <AddPanel title="Letterhead" label="Upload letterhead" icon="upload" subtitle="It is used for every letter" id="letterhead" open={Boolean(sp.letterhead)} notice={error && sp.letterhead && <Alert tone="error">{error}</Alert>}>
              <LetterheadForm key={`${own?.fileName}${own?.useOwn}${own?.topCm}${own?.bottomCm}`} own={own} />
            </AddPanel>
          </HeaderActions>
        }
      />
      {done && <Alert tone="success"><span>The {done.subject.toLowerCase()} for {done.toName} is saved. <a href={`/api/letter/${done.id}/pdf`} target="_blank" rel="noreferrer" className="underline underline-offset-4">Open the PDF</a> to print or send it.</span></Alert>}
      {sp.deleted && <Alert tone="success">Letter deleted.</Alert>}
      {sp.letterheadSaved && <Alert tone="success"><span>Letterhead saved. <a href="/api/letter/sample/pdf" target="_blank" rel="noreferrer" className="underline underline-offset-4">See how a letter looks on it</a>.</span></Alert>}

      <Card>
        <CardHeader title="All letters" subtitle={own?.useOwn ? "On your own letterhead" : "On the ready letterhead with your logo"} action={<a href="/api/letter/sample/pdf" target="_blank" rel="noreferrer" className="btn-row"><FileText className="h-4 w-4" /> See letterhead</a>} />
        <Table head={["Name", "Letter", "Ref", "Date", "Actions"]} main={0}>
          {letters.map((l) => (
            <tr key={l.id} className="hover:bg-slate-50">
              <td className="px-4 py-3"><p className="font-medium text-slate-900">{l.toName}</p><p className="text-sm text-slate-500">{l.job}</p></td>
              <td className="px-4 py-3">{LETTER_KINDS[l.kind as LetterKind].name}</td>
              <td className="whitespace-nowrap px-4 py-3">{l.refNo}</td>
              <td className="whitespace-nowrap px-4 py-3">{formatDate(l.date)}</td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <a href={`/api/letter/${l.id}/pdf`} target="_blank" rel="noreferrer" className="btn-row" aria-label={`Open the letter for ${l.toName}`}>Open PDF</a>
                  <Link href={`/admin/letters?edit=${l.id}`} scroll={false} className="btn-row" aria-label={`Edit the letter for ${l.toName}`}>Edit</Link>
                  <MoreMenu compact title={`More for the letter to ${l.toName}`}>
                    <ConfirmDelete action={deleteLetter} triggerClassName="danger" message={`Delete this letter for ${l.toName}? It cannot be brought back.`} fields={<input type="hidden" name="id" value={l.id} />}><Trash2 aria-hidden="true" /> Delete letter</ConfirmDelete>
                  </MoreMenu>
                </div>
              </td>
            </tr>
          ))}
          {letters.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No letters yet. Press New letter to write the first one.</td></tr>}
        </Table>
      </Card>

      {editing && (
        <AddPanel key={editing.id} title="Change the letter" subtitle={editing.refNo} back="/admin/letters" notice={error && <Alert tone="error">{error}</Alert>}>
          <LetterForm {...form} saved={{ ...editing, kind: editing.kind as LetterKind, staffId: editing.staffId ?? "", date: dateInputValue(editing.date), details: (editing.details ?? {}) as Details }} />
        </AddPanel>
      )}
    </div>
  );
}
