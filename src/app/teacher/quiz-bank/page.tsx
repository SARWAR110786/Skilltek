import { AddPanel } from "@/components/add-panel";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { connection } from "next/server";
import { Pencil, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser, getTeacherProfile } from "@/lib/guard";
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
import { QuizQuestionFields } from "@/components/quiz-question-fields";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { createBankQuestion, updateBankQuestion, deleteBankQuestion } from "./actions";

async function getData(teacherId: string, courseIds: string[]) {
  await connection();
  const [questions, courses] = await Promise.all([
    prisma.quizBankQuestion.findMany({
      where: { teacherId },
      include: { course: true, _count: { select: { quizQuestions: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.course.findMany({
      where: { id: { in: courseIds } },
      orderBy: { title: "asc" },
    }),
  ]);
  return { questions, courses };
}

export default async function QuizBankPage({
  searchParams,
}: {
  searchParams: Promise<{
    edit?: string;
    created?: string;
    updated?: string;
    error?: string;
  }>;
}) {
  const user = await requireUser("TEACHER");
  const teacher = await getTeacherProfile(user.id);
  const teacherId = teacher?.id ?? "";
  const courseIds = teacher?.courses.map((c) => c.id) ?? [];
  const { questions, courses } = await getData(teacherId, courseIds);
  const sp = await searchParams;
  const editing = sp.edit ? questions.find((q) => q.id === sp.edit) : undefined;

  const bankError = sp.error ? <Alert tone="error">{sp.error === "notfound" ? "That question could not be found." : "Question text and at least options A and B are required."}</Alert> : null;
  const questionForm = (
        <form
          action={editing ? updateBankQuestion : createBankQuestion}
          className="grid gap-4 sm:grid-cols-2"
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <QuizQuestionFields
            defaultText={editing?.text ?? ""}
            defaultOptionA={editing?.optionA ?? ""}
            defaultOptionB={editing?.optionB ?? ""}
            defaultOptionC={editing?.optionC ?? ""}
            defaultOptionD={editing?.optionD ?? ""}
            defaultCorrect={editing?.correctOption ?? "A"}
          />
          <Field label="Course" required>
            <Select name="courseId" required defaultValue={editing?.courseId ?? ""}>
              <option value="" disabled>Select a course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </Select>
          </Field>
          <div className="form-end">
            <AskButton ask={editing ? "Save this question?" : "Add this question?"} yes="Yes, save" review>{editing ? "Save changes" : "Add to bank"}</AskButton>
          </div>
        </form>
  );

  return (
    <div>
      <PageHeader
        title="Quiz bank"
        subtitle="Build a library of questions with answers to reuse across quizzes"
        action={!editing && <AddPanel title="Add a question" label="Add question" subtitle="Choose the right answer so quizzes are marked for you" id="add" open={Boolean(sp.error)} notice={bankError}>{questionForm}</AddPanel>}
      />

      {editing && <AddPanel key={editing.id} title="Edit question" back="/teacher/quiz-bank" notice={bankError}>{questionForm}</AddPanel>}

      {sp.created && <Alert tone="success">Question added to your quiz bank.</Alert>}
      {sp.updated && <Alert tone="success">Question updated.</Alert>}
      {sp.error === "required" && <Alert tone="error">Question text and at least options A and B are required.</Alert>}
      {sp.error === "notfound" && <Alert tone="error">That question could not be found.</Alert>}

      <Card>
        <CardHeader title="Questions" subtitle={`${questions.length} question${questions.length === 1 ? "" : "s"} in bank`} />
        <Table head={["Question", "Correct", "Course", "Used", "Actions"]}>
          {questions.map((q) => (
            <tr key={q.id} className="hover:bg-slate-50">
              <td className="max-w-md px-4 py-3">
                <p className="font-medium text-slate-800">{q.text}</p>
                <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">
                  A) {q.optionA}, B) {q.optionB}
                  {q.optionC ? `, C) ${q.optionC}` : ""}
                  {q.optionD ? `, D) ${q.optionD}` : ""}
                </p>
              </td>
              <td className="px-4 py-3"><b className="text-slate-900">{q.correctOption}</b></td>
              <td className="px-4 py-3 text-slate-600">{q.course?.title ?? "General"}</td>
              <td className="px-4 py-3">{q._count.quizQuestions}</td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <Link href={`/teacher/quiz-bank?edit=${q.id}`} className="btn-row" aria-label="Edit this question">
                    Edit
                  </Link>
                  <MoreMenu compact title="More for this question">
                    <ConfirmDelete
                      action={deleteBankQuestion}
                      triggerClassName="danger"
                      message="Delete this question from the bank?"
                      fields={<input type="hidden" name="id" value={q.id} />}
                    >
                      <Trash2 aria-hidden="true" /> Delete question
                    </ConfirmDelete>
                  </MoreMenu>
                </div>
              </td>
            </tr>
          ))}
          {questions.length === 0 && (
            <tr><td colSpan={6} className="px-4 py-10 text-center text-base text-slate-500">No questions yet. Press Add question to begin.</td></tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
