import { OPEN_COURSE } from "@/lib/batches";
import { connection } from "next/server";
import { AddPanel } from "@/components/add-panel";
import { CardTabs } from "@/components/card-tabs";
import { Alert, PageHeader } from "@/components/ui";
import { kindOf, KINDS, type Group } from "@/lib/card-kinds";
import { lastSign, office } from "@/lib/cards";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { studentStatusLabel } from "@/lib/student-status";
import { dateInputValue } from "@/lib/utils";
import { CardMaker, type Saved } from "./CardMaker";
import { SignForm } from "./SignForm";

const ERRORS: Record<string, string> = {
  kind: "Please choose what you want to issue.",
  date: "Please write the date and the valid until date.",
  students: "Please choose at least one student.",
  sign: "This signature could not be used. Please choose another picture.",
};
export type Search = Partial<Record<"kind" | "error" | "signed", string>>;

export async function MakerPage({ group, sp }: { group: Group; sp: Search }) {
  await connection();
  await requireUser("ADMIN", "cards");
  const asked = kindOf(sp.kind ?? ""), kind = asked?.group === group ? asked : KINDS.find((k) => k.group === group)!, page = group === "card" ? "cards" : "certificates";
  const [o, sign, students, courses, style] = await Promise.all([
    office(), lastSign(),
    prisma.student.findMany({ select: { id: true, admissionNo: true, status: true, exitReason: true, courseId: true, user: { select: { name: true } }, course: { select: { title: true } }, photo: { select: { studentId: true } } }, orderBy: { admissionNo: "asc" } }),
    prisma.course.findMany({ where: OPEN_COURSE, select: { id: true, title: true }, orderBy: { title: "asc" } }),
    prisma.cardStyle.findFirst({ where: { kind: kind.key }, select: { look: true } }),
  ]);
  const today = dateInputValue(), error = sp.error ? ERRORS[sp.error] : undefined;
  const pupils = students.map((s) => { const status = studentStatusLabel(s.status, s.exitReason); return { id: s.id, name: s.user.name, roll: s.admissionNo, course: s.course?.title ?? "", courseId: s.courseId ?? "", status: status === "ACTIVE" ? "Active" : status, photo: Boolean(s.photo) }; });
  return (
    <div>
      <CardTabs path={group === "card" ? "/admin/cards" : "/admin/cards/certificates"} />
      <PageHeader
        title={group === "card" ? "Cards" : "Certificates"}
        subtitle="Choose a design, choose the students, and issue"
        action={<AddPanel title="Signature" label={sign ? "Change signature" : "Add signature"} icon="upload" subtitle="It is printed on certificates and on the back of cards" id="sign" open={sp.error === "sign"} notice={sp.error === "sign" && <Alert tone="error">{ERRORS.sign}</Alert>}><SignForm key={sign?.id ?? "new"} sign={sign && { id: sign.id, name: sign.name, job: sign.job, picture: Boolean(sign.data) }} page={page} kind={kind.key} /></AddPanel>}
      />
      {error && sp.error !== "sign" && <Alert tone="error">{error}</Alert>}
      {sp.signed && <Alert tone="success">Signature saved.</Alert>}
      <CardMaker key={kind.key} group={group} kind={kind.key} saved={(style?.look as unknown as Saved) ?? null} colour={o.colour} pupils={pupils} courses={courses} today={today} until={`${Number(today.slice(0, 4)) + 1}${today.slice(4) === "-02-29" ? "-02-28" : today.slice(4)}`} sign={sign?.name ? `Signed by ${sign.name}${sign.data ? "" : ", with space to sign by hand"}` : "No signature yet. There is space to sign by hand."} />
    </div>
  );
}
