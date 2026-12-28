import { AskButton } from "@/components/ask";
import { AddPanel } from "@/components/add-panel";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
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
  Textarea,
} from "@/components/ui";
import { dateInputValue, formatDate } from "@/lib/utils";
import { ASSESSMENT_TYPES, assessmentAccess, assessmentClasses, assessmentsPath, manageableCourses } from "@/lib/assessments";
import { scopeStudentIds, workOf } from "@/lib/batches";
import { classLabel } from "@/lib/work-class";
import { createAssessment } from "@/lib/assessment-actions";

const ERRORS: Record<string, string> = {
  required: "Title, type, course, total marks (more than 0) and date are required.",
  notfound: "That assessment was not found or you can't manage it.",
};

/** Assessments list + "Create assessment" form (admin and teacher). */
export async function AssessmentsList({
  user,
  sp,
}: {
  user: SessionUser;
  sp: { course?: string; error?: string; deleted?: string };
}) {
  const role = user.role === "ADMIN" ? "ADMIN" : "TEACHER";
  const base = assessmentsPath(role);
  const courses = (await manageableCourses(user)) ?? [];
  const courseIds = courses.map((c) => c.id);
  const course = courseIds.includes(sp.course ?? "") ? (sp.course as string) : "";
  const acc = (await assessmentAccess(user))!;
  const classes = await assessmentClasses(acc);

  // The office sees all; a teacher the assessments of their batches and those for all batches of their courses.
  const assessments = await prisma.assessment.findMany({
    where: { AND: [course ? { courseId: course } : { courseId: { in: courseIds } }, ...(acc.admin ? [] : [workOf(acc.scope)])] },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: {
      course: { select: { title: true, _count: { select: { students: true, batches: true } } } },
      batch: { select: { name: true, _count: { select: { students: { where: { leftAt: null } } } } } },
      marks: { select: { status: true, marks: true, studentId: true } },
    },
  });
  // A teacher counts only their own students on work made for all batches.
  const mine = acc.admin ? null : new Set(await scopeStudentIds(acc.scope));

  return (
    <div>
      <PageHeader
        title="Assessments"
        subtitle="Offline tests, paper, verbal, practical and more. Enter marks; students see their results."
        action={
          courses.length > 0 && (
            <AddPanel title="Create an assessment" label="Create assessment" subtitle="Next you enter the marks" id="add" open={Boolean(sp.error)} notice={sp.error && ERRORS[sp.error] && <Alert tone="error">{ERRORS[sp.error]}</Alert>}>
              <form action={createAssessment} className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required>
              <Input name="title" placeholder="e.g. Mid-term MS Word paper" maxLength={150} required />
            </Field>
            <Field label="Type" required>
              <Select name="type" defaultValue="Written Paper" required>
                {ASSESSMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Class" required>
              <Select name="classId" defaultValue={classes.length === 1 ? classes[0].value : course ? `all:${course}` : ""} required>
                <option value="">Select class</option>
                {classes.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Total marks" required>
              <Input name="totalMarks" type="number" min={1} step="any" placeholder="e.g. 50" required />
            </Field>
            <Field label="Date" required>
              <Input name="date" type="date" defaultValue={dateInputValue()} required />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Description">
                <Textarea
                  name="description"
                  rows={2}
                  maxLength={2000}
                  placeholder="Optional: topics covered, instructions, etc."
                />
              </Field>
            </div>
            <div className="form-end">
              <AskButton ask="Create this assessment?" yes="Yes, create" review>Create &amp; enter marks</AskButton>
            </div>
          </form>
            </AddPanel>
          )
        }
      />

      {sp.error && ERRORS[sp.error] && <Alert tone="error">{ERRORS[sp.error]}</Alert>}
      {sp.deleted === "1" && <Alert tone="success">Assessment deleted.</Alert>}

      {courses.length === 0 ? (
        <Card className="mb-6">
          <p className="p-6 text-base text-slate-500">
            {role === "TEACHER"
              ? "No batch assigned yet, so you can't create assessments. Ask the office to give you a batch."
              : "Create a course first to add assessments."}
          </p>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="All assessments"
          subtitle={`${assessments.length} assessment${assessments.length === 1 ? "" : "s"}`}
          action={
            courses.length > 1 ? (
              <form method="get" className="flex items-center gap-2">
                <Select aria-label="Course" name="course" defaultValue={course} className="!w-auto !py-1.5 text-sm">
                  <option value="">All courses</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
                <Button type="submit" size="sm" variant="secondary">
                  Show
                </Button>
              </form>
            ) : undefined
          }
        />
        <Table head={["Date", "Assessment", "Class", "Total", "Marked", "Average", "Actions"]}>
          {assessments.map((a) => {
            const marks = mine && !a.batchId ? a.marks.filter((m) => mine.has(m.studentId)) : a.marks;
            const marked = marks.filter((m) => m.status === "MARKED" && m.marks != null);
            const avg = marked.length
              ? Math.round(
                  (marked.reduce((s, m) => s + (m.marks ?? 0), 0) / marked.length / a.totalMarks) * 1000,
                ) / 10
              : null;
            return (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(a.date)}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{a.title}</p>
                  <Badge tone="blue">{a.type}</Badge>
                </td>
                <td className="px-4 py-3 text-slate-600">{classLabel(a)}</td>
                <td className="px-4 py-3 text-slate-700">{a.totalMarks}</td>
                <td className="px-4 py-3 text-slate-700">
                  {marks.length} / {a.batch ? a.batch._count.students : a.course._count.students}
                </td>
                <td className="px-4 py-3 text-slate-700">{avg == null ? "—" : `${avg}%`}</td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={`${base}/${a.id}`}
                    className="inline-flex whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-brand-600"
                  >
                    Enter / view marks
                  </Link>
                </td>
              </tr>
            );
          })}
          {assessments.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-base text-slate-500">
                No assessments yet. Create one above.
              </td>
            </tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
