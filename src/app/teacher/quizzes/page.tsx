import { AskButton } from "@/components/ask";
import Link from "next/link";
import { AddPanel } from "@/components/add-panel";
import { connection } from "next/server";
import { Plus, Trash2 } from "lucide-react";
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

import { QuestionPicker } from "@/components/question-picker";
import { formatDateTime } from "@/lib/utils";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { createQuiz, deleteQuiz } from "./actions";

async function getData(teacherId: string, courseIds: string[], scope: Scope) {
  await connection();
  const [courses, bank, quizzes] = await Promise.all([
    prisma.course.findMany({ where: { id: { in: courseIds } }, orderBy: { title: "asc" } }),
    prisma.quizBankQuestion.findMany({
      where: { teacherId },
      include: { course: true },
      orderBy: { createdAt: "desc" },
    }),
    // Quizzes of this teacher's batches, and those made for all batches of their courses.
    prisma.quiz.findMany({
      where: workOf(scope),
      include: { course: { select: { title: true, _count: { select: { batches: true } } } }, batch: { select: { name: true } }, _count: { select: { questions: true, attempts: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return { courses, bank, quizzes };
}

export default async function TeacherQuizzesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  const user = await requireUser("TEACHER");
  const teacher = await getTeacherProfile(user.id);
  const teacherId = teacher?.id ?? "";
  const courseIds = teacher?.courses.map((c) => c.id) ?? [];
  const scope = teacher?.scope ?? NO_SCOPE;
  const { courses, bank, quizzes } = await getData(teacherId, courseIds, scope);
  const classes = classOptions(scope.batches);
  const sp = await searchParams;

  const groups = [
    { key: "general", label: "General", items: bank.filter((q) => !q.courseId) },
    ...courses.map((c) => ({
      key: c.id,
      label: c.title,
      items: bank.filter((q) => q.courseId === c.id),
    })),
  ].filter((g) => g.items.length > 0);

  return (
    <div>
      {!scope.batchIds.length && <Alert tone="info">No batch assigned yet. Ask the office to give you a batch.</Alert>}
      <PageHeader title="Quizzes" subtitle="Create quizzes from your bank and give them to a class" 
        action={
          <AddPanel title="Create a quiz" subtitle="Pick a course and the questions" label="Create quiz" id="add" notice={sp.error && <Alert tone="error">{sp.error === "noquestions" ? "Select at least one question from your quiz bank." : "Please provide a title and choose one of your classes."}</Alert>} open={Boolean(sp.error)}>
        <form action={createQuiz} className="grid gap-4 sm:grid-cols-2">
          <Field label="Title"><Input name="title" placeholder="e.g. Chapter 1 Test" required /></Field>
          <Field label="Class">
            <Select name="classId" required defaultValue={classes.length === 1 ? classes[0].value : ""}>
              <option value="" disabled>Select a class</option>
              {classes.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Duration (minutes)"><Input name="durationMinutes" type="number" min={1} defaultValue={15} /></Field>
          <Field label="Total marks">
            <Input name="totalMarks" type="number" min={1} step={0.5} defaultValue={5} placeholder="e.g. 5" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <textarea maxLength={2000}
                name="description"
                rows={2}
                placeholder="Optional instructions for students"
                className="w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-200"
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <span className="mb-1.5 block font-semibold text-slate-800">Questions from bank</span>
            <QuestionPicker groups={groups.map((g) => ({ key: g.key, label: g.label, items: g.items.map((q) => ({ id: q.id, text: q.text, marks: q.marks })) }))} />
          </div>
          <div className="form-end">
            <AskButton disabled={bank.length === 0} ask="Create this quiz?" yes="Yes, create quiz" review note="Students see it only after you assign it."><Plus className="h-4 w-4" /> Create quiz</AskButton>
          </div>
        </form>
      </AddPanel>
        }
      />

      {sp.error === "required" && <Alert tone="error">Please provide a title and choose one of your classes.</Alert>}
      {sp.error === "noquestions" && <Alert tone="error">Select at least one question from your quiz bank.</Alert>}
      {sp.deleted && <Alert tone="success">Quiz deleted.</Alert>}

      {bank.length === 0 && (
        <Alert tone="info">
          Your quiz bank is empty. <Link href="/teacher/quiz-bank" className="font-semibold underline">Add questions first</Link>.
        </Alert>
      )}

      <Card>
        <CardHeader title="All quizzes" subtitle={`${quizzes.length} quiz${quizzes.length === 1 ? "" : "zes"}`} />
        <Table head={["Title", "Class", "Questions", "Marks", "Attempts", "Status", "Actions"]}>
          {quizzes.map((q) => (
            <tr key={q.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link href={`/teacher/quizzes/${q.id}`} className="font-medium text-slate-800 hover:text-brand-600">{q.title}</Link>
                <p className="text-sm text-slate-500">{formatDateTime(q.createdAt)}</p>
              </td>
              <td className="px-4 py-3 text-slate-600">{classLabel(q)}</td>
              <td className="px-4 py-3 text-slate-600">{q._count.questions}</td>
              <td className="px-4 py-3 text-slate-600">{q.totalMarks}</td>
              <td className="px-4 py-3 text-slate-600">{q._count.attempts}</td>
              <td className="px-4 py-3">
                <Badge tone={q.status === "ASSIGNED" ? "green" : "gray"}>{q.status}</Badge>
              </td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <Link href={`/teacher/quizzes/${q.id}`} className="btn-row" aria-label={`Open ${q.title}`}>Open</Link>
                  {mayEdit(scope, q) && (
                    <MoreMenu compact title={`More for ${q.title}`}>
                      <ConfirmDelete
                        action={deleteQuiz}
                        triggerClassName="danger"
                        message={`Delete quiz "${q.title}"?`}
                        fields={<input type="hidden" name="id" value={q.id} />}
                      >
                        <Trash2 aria-hidden="true" /> Delete quiz
                      </ConfirmDelete>
                    </MoreMenu>
                  )}
                </div>
              </td>
            </tr>
          ))}
          {quizzes.length === 0 && (
            <tr><td colSpan={7} className="px-4 py-10 text-center text-base text-slate-500">No quizzes yet.</td></tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
