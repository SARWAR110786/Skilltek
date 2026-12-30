import { LinkedText } from "@/components/linked-text";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { SmartFileInput } from "@/components/smart-file-input";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CheckCircle2, Download, Eye, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser, getTeacherProfile } from "@/lib/guard";
import { NO_SCOPE, mayEdit, scopeStudentIds } from "@/lib/batches";
import { classOptions, classValue } from "@/lib/work-class";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  HeaderActions,
} from "@/components/ui";
import { UPLOAD_ERROR_TEXT } from "@/lib/uploads";
import { AiAssistTextarea } from "@/components/ai-assist";
import { MarksSelect } from "@/components/marks-select";
import { dateInputValue, formatDate, formatDateTime } from "@/lib/utils";
import {
  updateAssignment,
  toggleAssignmentStatus,
  deleteAssignment,
  deleteAssignmentAttachment,
} from "../actions";
import { gradeSubmission } from "../grade.actions";

async function getData(id: string, courseIds: string[]) {
  await connection();
  const [assignment, courses] = await Promise.all([
    prisma.assignment.findUnique({
      where: { id },
      include: {
        course: true,
        batch: { select: { name: true } },
        attachments: { orderBy: { createdAt: "asc" } },
        submissions: {
          include: { student: { include: { user: true } }, files: true },
          orderBy: { submittedAt: "desc" },
        },
      },
    }),
    prisma.course.findMany({ where: { id: { in: courseIds } }, orderBy: { title: "asc" } }),
  ]);
  return { assignment, courses };
}

export default async function TeacherAssignmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; updated?: string; error?: string }>;
}) {
  const user = await requireUser("TEACHER");
  const teacher = await getTeacherProfile(user.id);
  const { id } = await params;
  const sp = await searchParams;
  const teacherId = teacher?.id ?? "";
  const courseIds = teacher?.courses.map((c) => c.id) ?? [];
  const { assignment, courses } = await getData(id, courseIds);

  const scope = teacher?.scope ?? NO_SCOPE;
  // Open only for work of this teacher's batches, or made for all batches of their course.
  if (!assignment || !(assignment.batchId ? scope.batchIds.includes(assignment.batchId) : scope.courseIds.includes(assignment.courseId))) notFound();
  const canEdit = mayEdit(scope, assignment);
  const mine = assignment.batchId ? null : new Set(await scopeStudentIds(scope, assignment.courseId));
  const submissions = mine ? assignment.submissions.filter((s) => mine.has(s.studentId)) : assignment.submissions;
  const classes = classOptions(scope.batches, { batchId: assignment.batchId, courseId: assignment.courseId, courseTitle: assignment.course.title });

  return (
    <div>
      <Link href="/teacher/assignments" className="mb-3 inline-flex items-center gap-1 text-base text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Back to assignments
      </Link>
      <PageHeader
        title={assignment.title}
        subtitle={`${assignment.batch ? `${assignment.course.title}, ${assignment.batch.name}` : `${assignment.course.title}, all batches`}, ${assignment.marks} marks${assignment.dueDate ? `, due ${formatDate(assignment.dueDate)}` : ""}`}
        action={canEdit &&
          <HeaderActions>
            <form action={toggleAssignmentStatus}>
              <input type="hidden" name="id" value={assignment.id} />
              <AskButton variant={assignment.status === "ASSIGNED" ? "secondary" : "primary"} ask={assignment.status === "ASSIGNED" ? "Take this assignment back from students?" : "Give this assignment to students?"} note={assignment.course.title} yes={assignment.status === "ASSIGNED" ? "Yes, take it back" : "Yes, assign"}>
                {assignment.status === "ASSIGNED" ? "Unassign" : "Assign to students"}
              </AskButton>
            </form>
            <MoreMenu title="More actions">
              <ConfirmDelete action={deleteAssignment} message={`Delete assignment "${assignment.title}"? This cannot be undone.`} triggerClassName="danger" fields={<input type="hidden" name="id" value={assignment.id} />}>
                <Trash2 aria-hidden="true" /> Delete assignment
              </ConfirmDelete>
            </MoreMenu>
          </HeaderActions>
        }
      />

      {sp.created && <Alert tone="success">Assignment created.</Alert>}
      {sp.updated && <Alert tone="success">Assignment updated.</Alert>}
      {sp.error === "required" && <Alert tone="error">Please provide a title and choose one of your classes.</Alert>}
      {sp.error && UPLOAD_ERROR_TEXT[sp.error] && <Alert tone="error">{UPLOAD_ERROR_TEXT[sp.error]}</Alert>}

      <div className="mb-6"><Badge tone={assignment.status === "ASSIGNED" ? "green" : "gray"}>{assignment.status}</Badge></div>

      <div className="mb-6">
          <Card>
            <CardHeader title="Submissions" subtitle={`${submissions.length} submitted`} />
            <Table wide head={["Student", "Files", "Marks", "Submitted"]}>
              {submissions.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{s.student.user.name}</p>
                    {s.note && <p className="whitespace-pre-line break-words text-base text-slate-600"><LinkedText>{s.note}</LinkedText></p>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      {s.files.map((f) => (
                        <div key={f.id} className="flex items-center gap-2">
                          <span className="max-w-[180px] truncate text-sm text-slate-600" title={f.fileName}>
                            {f.fileName}
                          </span>
                          <a
                            href={`/api/files/${f.id}?kind=submission&disposition=inline`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                            aria-label={`View ${f.fileName}`}
                            title="View"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </a>
                          <a
                            href={`/api/files/${f.id}?kind=submission`}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                            aria-label={`Download ${f.fileName}`}
                            title="Download"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      ))}
                      {s.files.length === 0 && <span className="text-sm text-slate-500">No files</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <form action={gradeSubmission} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={s.id} />
                      <MarksSelect
                        max={assignment.marks}
                        defaultValue={s.marksObtained}
                        className="!w-36"
                      />
                      <Button type="submit" size="sm">Save</Button>
                    </form>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-500">{formatDateTime(s.submittedAt)}</td>
                </tr>
              ))}
              {submissions.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-10 text-center text-base text-slate-500">No submissions yet.</td></tr>
              )}
            </Table>
          </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {canEdit ? <Card>
          <CardHeader title="Edit assignment" />
          <form action={updateAssignment} className="grid gap-4 p-5">
            <input type="hidden" name="id" value={assignment.id} />
            <Field label="Title"><Input name="title" defaultValue={assignment.title} required /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Class">
                <Select name="classId" defaultValue={classValue(assignment)} required>
                  {classes.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Marks"><Input name="marks" type="number" min={0} defaultValue={assignment.marks} /></Field>
            </div>
            <Field label="Deadline (days after creation)">
              <Input
                name="days"
                type="number"
                min={1}
                defaultValue={
                  assignment.dueDate
                    ? Math.max(1, Math.round((assignment.dueDate.getTime() - assignment.createdAt.getTime()) / 86_400_000))
                    : undefined
                }
              />
            </Field>
            <Field label="Description / instructions">
              <AiAssistTextarea name="description" kind="assignment" rows={3} defaultValue={assignment.description ?? ""} />
            </Field>
            <Field label="Add reference files">
              <SmartFileInput />
            </Field>
            <AskButton ask="Save these changes?" yes="Yes, save" review><CheckCircle2 className="h-4 w-4" /> Save changes</AskButton>
          </form>
        </Card> : <Card><CardHeader title="Made for all batches" subtitle="Another teacher or the office made this assignment. You see and mark your own students' work." /></Card>}

        <div className="space-y-6">
          <Card>
            <CardHeader title="Reference files" subtitle={`${assignment.attachments.length} file${assignment.attachments.length === 1 ? "" : "s"}`} />
            <ul className="divide-y divide-slate-100">
              {assignment.attachments.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium text-slate-800">{f.fileName}</p>
                    <p className="text-sm text-slate-500">{(f.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <div className="row-actions">
                    <a href={`/api/files/${f.id}?kind=attachment`} className="btn-row" aria-label={`Download ${f.fileName}`}>
                      <Download className="h-4 w-4" aria-hidden="true" /> Download
                    </a>
                    {canEdit && <MoreMenu compact title={`More for ${f.fileName}`}><ConfirmDelete triggerClassName="danger" action={deleteAssignmentAttachment} message={`Delete the file "${f.fileName}"? Students will not see it any more.`} fields={<input type="hidden" name="id" value={f.id} />}>
                      <Trash2 aria-hidden="true" /> Delete file
                    </ConfirmDelete></MoreMenu>}
                  </div>
                </li>
              ))}
              {assignment.attachments.length === 0 && <li className="p-6 text-center text-base text-slate-500">No files attached.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
