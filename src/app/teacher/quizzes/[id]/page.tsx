import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CheckCircle2, Trash2 } from "lucide-react";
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
import { AiAssistTextarea } from "@/components/ai-assist";
import { QuestionPicker } from "@/components/question-picker";
import { formatDateTime } from "@/lib/utils";
import { updateQuiz, toggleQuizStatus, deleteQuiz } from "../actions";

async function getData(id: string, teacherId: string, courseIds: string[]) {
  await connection();
  const [quiz, courses, bank] = await Promise.all([
    prisma.quiz.findUnique({
      where: { id },
      include: {
        course: true,
        batch: { select: { name: true } },
        questions: { orderBy: { order: "asc" }, include: { question: true } },
        attempts: { include: { student: { include: { user: true } } }, orderBy: { submittedAt: "desc" } },
      },
    }),
    prisma.course.findMany({ where: { id: { in: courseIds } }, orderBy: { title: "asc" } }),
    prisma.quizBankQuestion.findMany({ where: { teacherId }, include: { course: true }, orderBy: { createdAt: "desc" } }),
  ]);
  return { quiz, courses, bank };
}

export default async function TeacherQuizDetailPage({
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
  const { quiz, courses, bank } = await getData(id, teacherId, courseIds);

  const scope = teacher?.scope ?? NO_SCOPE;
  // Open only for a quiz of this teacher's batches, or made for all batches of their course.
  const visible = quiz && (quiz.batchId ? scope.batchIds.includes(quiz.batchId) : scope.courseIds.includes(quiz.courseId));
  if (!quiz || !visible) notFound();
  const canEdit = mayEdit(scope, quiz);
  // A quiz for all batches: this teacher sees only their own students' results.
  const mine = quiz.batchId ? null : new Set(await scopeStudentIds(scope, quiz.courseId));
  const attempts = mine ? quiz.attempts.filter((a) => mine.has(a.studentId)) : quiz.attempts;
  const classes = classOptions(scope.batches, { batchId: quiz.batchId, courseId: quiz.courseId, courseTitle: quiz.course.title });

  const selected = new Set(quiz.questions.map((q) => q.questionId));
  const groups = [
    { key: "general", label: "General", items: bank.filter((q) => !q.courseId) },
    ...courses.map((c) => ({ key: c.id, label: c.title, items: bank.filter((q) => q.courseId === c.id) })),
  ].filter((g) => g.items.length > 0);

  const avgScore = attempts.length
    ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length)
    : 0;

  return (
    <div>
      <Link href="/teacher/quizzes" className="mb-3 inline-flex items-center gap-1 text-base text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Back to quizzes
      </Link>
      <PageHeader
        title={quiz.title}
        subtitle={`${quiz.batch ? `${quiz.course.title}, ${quiz.batch.name}` : `${quiz.course.title}, all batches`}, ${quiz.totalMarks} marks, ${quiz.durationMinutes} min`}
        action={canEdit &&
          <HeaderActions>
            <form action={toggleQuizStatus}>
              <input type="hidden" name="id" value={quiz.id} />
              <AskButton variant={quiz.status === "ASSIGNED" ? "secondary" : "primary"} ask={quiz.status === "ASSIGNED" ? "Take this quiz back from students?" : "Give this quiz to students?"} note={quiz.course.title} yes={quiz.status === "ASSIGNED" ? "Yes, take it back" : "Yes, assign"}>
                {quiz.status === "ASSIGNED" ? "Unassign" : "Assign to students"}
              </AskButton>
            </form>
            <MoreMenu title="More actions">
              <ConfirmDelete action={deleteQuiz} message={`Delete quiz "${quiz.title}"? This cannot be undone.`} triggerClassName="danger" fields={<input type="hidden" name="id" value={quiz.id} />}>
                <Trash2 aria-hidden="true" /> Delete quiz
              </ConfirmDelete>
            </MoreMenu>
          </HeaderActions>
        }
      />

      {sp.created && <Alert tone="success">Quiz created.</Alert>}
      {sp.updated && <Alert tone="success">Quiz updated.</Alert>}
      {sp.error === "required" && <Alert tone="error">Please provide a title and choose one of your classes.</Alert>}
      {sp.error === "noquestions" && <Alert tone="error">Select at least one question.</Alert>}
      {sp.error === "locked" && (
        <Alert tone="error">
          Students have already attempted this quiz, so it can no longer be edited. Create a new quiz instead.
        </Alert>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Badge tone={quiz.status === "ASSIGNED" ? "green" : "gray"}>{quiz.status}</Badge>
        <span className="text-base text-slate-500">{attempts.length} attempt{attempts.length === 1 ? "" : "s"}</span>
        {attempts.length > 0 && <span className="text-base text-slate-500">Average score: {avgScore}/{quiz.totalMarks}</span>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {canEdit ? <Card>
          <CardHeader title="Edit quiz" />
          <form action={updateQuiz} className="grid gap-4 p-5">
            <input type="hidden" name="id" value={quiz.id} />
            <Field label="Title"><Input name="title" defaultValue={quiz.title} required /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Class">
                <Select name="classId" defaultValue={classValue(quiz)} required>
                  {classes.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Duration (minutes)"><Input name="durationMinutes" type="number" min={1} defaultValue={quiz.durationMinutes} /></Field>
            </div>
            <Field label="Description">
              <AiAssistTextarea name="description" kind="quiz" rows={2} defaultValue={quiz.description ?? ""} />
            </Field>
            <div>
              <span className="mb-1.5 block font-semibold text-slate-800">Questions</span>
              <QuestionPicker
                groups={groups.map((g) => ({ key: g.key, label: g.label, items: g.items.map((q) => ({ id: q.id, text: q.text, marks: q.marks })) }))}
                initialSelected={Array.from(selected)}
              />
            </div>
            <AskButton ask="Save these changes?" yes="Yes, save" review><CheckCircle2 className="h-4 w-4" /> Save changes</AskButton>
          </form>
        </Card> : <Card><CardHeader title="Made for all batches" subtitle="Another teacher or the office made this quiz. You see your own students' results." /></Card>}

        <Card>
          <CardHeader title="Attempts" subtitle={`${attempts.length} submission${attempts.length === 1 ? "" : "s"}`} />
          <Table head={["Student", "Score", "Status", "Submitted"]}>
            {attempts.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{a.student.user.name}</td>
                <td className="px-4 py-3 text-slate-600">{a.score}/{a.total}</td>
                <td className="px-4 py-3">
                  {a.violated
                    ? <Badge tone="red">Violated</Badge>
                    : <Badge tone={a.score >= a.total / 2 ? "green" : "amber"}>{a.score >= a.total / 2 ? "Passed" : "Low"}</Badge>}
                </td>
                <td className="px-4 py-3 text-sm text-slate-500">{formatDateTime(a.submittedAt)}</td>
              </tr>
            ))}
            {attempts.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-base text-slate-500">No attempts yet.</td></tr>
            )}
          </Table>
        </Card>
      </div>
    </div>
  );
}
