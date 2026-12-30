import { AskButton } from "@/components/ask";
import Link from "next/link";
import { AddPanel } from "@/components/add-panel";
import { SmartFileInput } from "@/components/smart-file-input";
import { connection } from "next/server";
import { Plus, Trash2, Eye } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser, getTeacherProfile } from "@/lib/guard";
import { NO_SCOPE, mayEdit, workOf, type Scope } from "@/lib/batches";
import { classLabel, classOptions } from "@/lib/work-class";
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
} from "@/components/ui";
import { UPLOAD_ERROR_TEXT } from "@/lib/uploads";

import { formatDate } from "@/lib/utils";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { createAssignment, deleteAssignment } from "./actions";

async function getData(teacherId: string, courseIds: string[], scope: Scope) {
  await connection();
  const [courses, assignments] = await Promise.all([
    prisma.course.findMany({ where: { id: { in: courseIds } }, orderBy: { title: "asc" } }),
    prisma.assignment.findMany({
      // Assignments of this teacher's batches, and those made for all batches of their courses.
      where: workOf(scope),
      include: { course: { select: { title: true, _count: { select: { batches: true } } } }, batch: { select: { name: true } }, _count: { select: { submissions: true, attachments: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return { courses, assignments };
}

export default async function TeacherAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  const user = await requireUser("TEACHER");
  const teacher = await getTeacherProfile(user.id);
  const teacherId = teacher?.id ?? "";
  const courseIds = teacher?.courses.map((c) => c.id) ?? [];
  const scope = teacher?.scope ?? NO_SCOPE;
  const { courses, assignments } = await getData(teacherId, courseIds, scope);
  const classes = classOptions(scope.batches);
  const sp = await searchParams;

  return (
    <div>
      {!scope.batchIds.length && <Alert tone="info">No batch assigned yet. Ask the office to give you a batch.</Alert>}
      <PageHeader title="Assignments" subtitle="Create assignments and share resources with your classes" 
        action={
          <AddPanel title="Create an assignment" subtitle="You can attach files for students" label="Create assignment" id="add" notice={sp.error && <Alert tone="error">{UPLOAD_ERROR_TEXT[sp.error] ?? "Please provide a title, one of your classes, and marks greater than 0."}</Alert>} open={Boolean(sp.error)}>
        <form action={createAssignment} className="grid gap-4 sm:grid-cols-2">
          <Field label="Title"><Input name="title" placeholder="e.g. Build a landing page" required /></Field>
          <Field label="Class">
            <Select name="classId" required defaultValue={classes.length === 1 ? classes[0].value : ""}>
              <option value="" disabled>Select a class</option>
              {classes.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Marks" required><Input name="marks" type="number" min={1} defaultValue={10} required /></Field>
          <Field label="Deadline (days after creation)"><Input name="days" type="number" min={1} defaultValue={7} /></Field>
          <div className="sm:col-span-2">
            <Field label="Description / instructions">
              <textarea maxLength={2000}
                name="description"
                rows={3}
                placeholder="What should students do?"
                className="w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-200"
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Reference files" hint="Optional. One or more files for students.">
              <SmartFileInput />
            </Field>
          </div>
          <div className="form-end">
            <AskButton disabled={courses.length === 0} ask="Create this assignment?" yes="Yes, create assignment" review note="Students see it only after you assign it."><Plus className="h-4 w-4" /> Create assignment</AskButton>
          </div>
        </form>
      </AddPanel>
        }
      />

          {sp.error === "required" && <Alert tone="error">Please provide a title, a valid course, and marks greater than 0.</Alert>}
          {sp.error && UPLOAD_ERROR_TEXT[sp.error] && <Alert tone="error">{UPLOAD_ERROR_TEXT[sp.error]}</Alert>}
      {sp.deleted && <Alert tone="success">Assignment deleted.</Alert>}

      <Card>
        <CardHeader title="All assignments" subtitle={`${assignments.length} assignment${assignments.length === 1 ? "" : "s"}`} />
        <Table head={["Title", "Class", "Deadline", "Submissions", "Status", "Actions"]}>
          {assignments.map((a) => (
            <tr key={a.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link href={`/teacher/assignments/${a.id}`} className="font-medium text-slate-800 hover:text-brand-600">{a.title}</Link>
                <p className="text-sm text-slate-500">{a.marks} marks, {a._count.attachments} {a._count.attachments === 1 ? "file" : "files"}</p>
              </td>
              <td className="px-4 py-3 text-slate-600">{classLabel(a)}</td>
              <td className="px-4 py-3 whitespace-nowrap text-slate-600">{a.dueDate ? formatDate(a.dueDate) : "—"}</td>
              <td className="px-4 py-3 text-slate-600">{a._count.submissions}</td>
              <td className="px-4 py-3"><Badge tone={a.status === "ASSIGNED" ? "green" : "gray"}>{a.status}</Badge></td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <Link href={`/teacher/assignments/${a.id}`} className="btn-row" aria-label={`Open ${a.title}`}>Open</Link>
                  {a._count.submissions > 0 && (
                    <Link href={`/teacher/assignments/${a.id}/submissions`} className="btn-row" aria-label={`Submissions for ${a.title}`}>
                      Submissions
                    </Link>
                  )}
                  {mayEdit(scope, a) && (
                    <MoreMenu compact title={`More for ${a.title}`}>
                      <ConfirmDelete
                        action={deleteAssignment}
                        triggerClassName="danger"
                        message={`Delete assignment "${a.title}"?`}
                        fields={<input type="hidden" name="id" value={a.id} />}
                      >
                        <Trash2 aria-hidden="true" /> Delete assignment
                      </ConfirmDelete>
                    </MoreMenu>
                  )}
                </div>
              </td>
            </tr>
          ))}
          {assignments.length === 0 && (
            <tr><td colSpan={6} className="px-4 py-10 text-center text-base text-slate-500">No assignments yet. Press Create assignment to begin.</td></tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
