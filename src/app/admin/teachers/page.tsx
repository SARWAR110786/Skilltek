import { OPEN_COURSE } from "@/lib/batches";
import { requireUser } from "@/lib/guard";
import { ImportPanel } from "@/components/import-panel";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { AddPanel } from "@/components/add-panel";
import { connection } from "next/server";
import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  HeaderActions,
  PageHeader,
  Table,
} from "@/components/ui";
import { DownloadForm } from "@/components/download-form";
import { CoursePicker } from "@/components/course-picker";
import { NumericInput } from "@/components/numeric-input";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { createTeacher, deleteTeacher, updateTeacher } from "./actions";

export const instant = false;

async function getData(search?: string) {
  await connection();
  const query = search?.trim();

  const where: Prisma.TeacherWhereInput | undefined = query
    ? {
        OR: [
          { user: { name: { contains: query, mode: "insensitive" } } },
          { user: { email: { contains: query, mode: "insensitive" } } },
          { user: { phone: { contains: query, mode: "insensitive" } } },
          { cnic: { contains: query, mode: "insensitive" } },
          {
            courses: {
              some: { title: { contains: query, mode: "insensitive" } },
            },
          },
        ],
      }
    : undefined;

  const [teachers, courses] = await Promise.all([
    prisma.teacher.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { user: true, courses: { orderBy: { title: "asc" } } },
    }),
    prisma.course.findMany({ where: OPEN_COURSE, orderBy: { title: "asc" } }),
  ]);
  return { teachers, courses };
}

const ERRORS: Record<string, string> = {
  required: "Please fill in every field — all fields are required.",
  name: "Enter a valid full name (2–80 characters).",
  invalidEmail: "Enter a valid email address.",
  email: "A user with that email already exists.",
  password: "Password must be between 6 and 72 characters.",
  phone: "Enter a valid 11-digit phone number, e.g. 0300-1234567.",
  cnic: "Enter a valid 13-digit CNIC in the format XXXXX-XXXXXXX-X, e.g. 41409-1234567-1.",
  course: "Select at least one valid course.",
  inuse:
    "This teacher has quizzes, assignments or quiz-bank questions. Deleting them would also delete students' quiz results and submissions, so it was blocked. Reassign their courses to another teacher instead.",
};

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    q?: string;
    created?: string;
    updated?: string;
    edit?: string;
  }>;
}) {
  await requireUser("ADMIN", "teachers");
  const sp = await searchParams;
  const { teachers, courses } = await getData();
  const error = sp.error ? ERRORS[sp.error] : null;
  const editing = sp.edit ? teachers.find((t) => t.id === sp.edit) : null;

  return (
    <div>
      <PageHeader
        title="Teachers"
        subtitle={`${teachers.length} teacher${teachers.length === 1 ? "" : "s"}`}
        action={
          <HeaderActions
            primary={
          <AddPanel title="Add a teacher" label="Add teacher" subtitle="This also makes the login" notice={error && <Alert tone="error">{error}</Alert>} id="add" open={Boolean(error) && sp.error !== "inuse"}>
          {courses.length === 0 && (
            <div className="px-5 pt-4">
              <Alert tone="info">
                No courses yet.{" "}
                <Link href="/admin/courses" className="underline">
                  Create a course
                </Link>{" "}
                before adding a teacher.
              </Alert>
            </div>
          )}
          <form action={createTeacher} className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input
                name="name"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            </Field>
            <Field label="Email" required>
              <Input
                name="email"
                type="email"
                required
                autoComplete="email"
              />
            </Field>
            <Field label="Password" hint="Set the teacher's login password (min 6 characters)" required>
              <Input
                name="password"
                type="password"
                minLength={6}
                maxLength={72}
                required
                autoComplete="new-password"
                placeholder="At least 6 characters"
              />
            </Field>
            <Field label="Phone" required>
              <NumericInput mode="phone" name="phone" required />
            </Field>
            <Field label="CNIC" required>
              <NumericInput
                mode="cnic"
                name="cnic"
                placeholder="35202-1234567-1"
                required
              />
            </Field>
            <div className="sm:col-span-2">
              <span className="mb-1.5 block font-semibold text-slate-800">
                Assign courses
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </span>
              <CoursePicker courses={courses} />
              <span className="mt-1 block text-sm text-slate-500">
                Select one or more courses.
              </span>
            </div>
            <div className="form-end">
              <AskButton disabled={courses.length === 0} ask="Add this teacher?" yes="Yes, add teacher" review note="This makes a login for the teacher.">
                Add teacher
              </AskButton>
            </div>
          </form>
        </AddPanel>
            }
          >
            <ImportPanel kind="teachers" label="Import teachers" />
          </HeaderActions>
        }
      />

      {editing && (
        <AddPanel key={editing.id} title="Edit teacher" subtitle={editing.user.name} back="/admin/teachers" notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={updateTeacher} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={editing.id} />
            <Field label="Full name" required>
              <Input
                name="name"
                defaultValue={editing.user.name}
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            </Field>
            <Field label="Email" required>
              <Input
                name="email"
                type="email"
                defaultValue={editing.user.email}
                required
                autoComplete="email"
              />
            </Field>
            <Field label="New password" hint="Leave blank to keep current">
              <Input
                name="password"
                type="password"
                minLength={6}
                maxLength={72}
                autoComplete="new-password"
                placeholder="At least 6 characters"
              />
            </Field>
            <Field label="Phone" required>
              <NumericInput
                mode="phone"
                name="phone"
                defaultValue={editing.user.phone ?? ""}
                required
              />
            </Field>
            <Field label="CNIC" required>
              <NumericInput
                mode="cnic"
                name="cnic"
                defaultValue={editing.cnic ?? ""}
                placeholder="35202-1234567-1"
                required
              />
            </Field>
            <div className="sm:col-span-2">
              <span className="mb-1.5 block font-semibold text-slate-800">
                Assign courses
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </span>
              <CoursePicker
                courses={courses}
                selected={editing.courses.map((c) => c.id)}
              />
              <span className="mt-1 block text-sm text-slate-500">
                Select one or more courses.
              </span>
            </div>
            <div className="form-end">
              <AskButton disabled={courses.length === 0} ask="Save these changes?" yes="Yes, save" review>
                Save changes
              </AskButton>
            </div>
          </form>
        </AddPanel>
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {sp.created === "1" && <Alert tone="success">Teacher created successfully.</Alert>}
      {sp.updated === "1" && <Alert tone="success">Teacher updated successfully.</Alert>}

      {/* Search removed as requested */}

      {/* Download removed as requested */}

      <Card>
        <CardHeader title="All teachers" />
        <Table wide head={["Teacher", "Courses", "Actions"]}>
          {teachers.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{t.user.name}</p>
                <p className="text-sm text-slate-500">{t.user.email}</p>
                {t.cnic && <p className="text-sm text-slate-500">CNIC: {t.cnic}</p>}
              </td>
              <td className="px-4 py-3">
                {t.courses.length ? (
                  <p className="text-slate-700">{t.courses.map((c) => c.title).join(", ")}</p>
                ) : (
                  <span className="text-slate-500">—</span>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <Link href={`/admin/teachers?edit=${t.id}`} className="btn-row" aria-label={`Edit ${t.user.name}`}>Edit</Link>
                  <Link href={`/admin/salaries/people?teacher=${t.id}`} className="btn-row" aria-label={`Salary of ${t.user.name}`}>Salary</Link>
                  <MoreMenu compact title={`More for ${t.user.name}`}>
                    <ConfirmDelete
                      action={deleteTeacher}
                      triggerClassName="danger"
                      message={`Delete ${t.user.name}? This will remove their login and unassign their courses.`}
                      fields={<input type="hidden" name="id" value={t.id} />}
                    >
                      <Trash2 aria-hidden="true" /> Delete teacher
                    </ConfirmDelete>
                  </MoreMenu>
                </div>
              </td>
            </tr>
          ))}
          {teachers.length === 0 && (
            <tr>
              <td colSpan={3} className="px-4 py-10 text-center text-base text-slate-500">
                No teachers yet. Press Add teacher to begin.
              </td>
            </tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
