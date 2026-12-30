import { getSession } from "@/lib/auth";
import { OPEN_COURSE } from "@/lib/batches";
import { requireUser } from "@/lib/guard";
import { ImportPanel } from "@/components/import-panel";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { AddPanel } from "@/components/add-panel";
import { connection } from "next/server";
import { Merge, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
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
  Select,
  Table,
} from "@/components/ui";

import { DownloadForm } from "@/components/download-form";
import { MoreMenu } from "@/components/more-menu";
import { ConfirmDelete } from "@/components/confirm-delete";
import { createCourse, deleteCourse, updateCourse } from "./actions";
import { dateInputValue, formatDate } from "@/lib/utils";
import { CourseDates } from "@/components/course-dates";

export const instant = false;

async function getData() {
  await connection();
  const [courses, teachers] = await Promise.all([
    prisma.course.findMany({
      // Courses joined into another are hidden: they live on as batches there.
      where: OPEN_COURSE,
      orderBy: { createdAt: "desc" },
      include: {
        teacher: { include: { user: true } },
        _count: { select: { students: true } },
        batches: { select: { status: true, seats: true, teachers: { where: { toDate: null }, select: { teacher: { select: { user: { select: { name: true } } } } } }, _count: { select: { students: { where: { leftAt: null } } } } } },
      },
    }),
    prisma.teacher.findMany({
      orderBy: { user: { name: "asc" } },
      include: { user: true },
    }),
  ]);
  return { courses, teachers };
}

const ERRORS: Record<string, string> = {
  required: "Please fill in all required fields correctly.",
  title: "Course title already exists.",
  dates: "Please pick a start and an end date (the end can't be before the start, and a course can be at most 60 months).",
  inuse:
    "This course still has students, quizzes, assignments or assessments, so it can't be deleted. Untick \"Active course\" when editing it to hide it instead.",
};

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    updated?: string;
    edit?: string;
  }>;
}) {
  await requireUser("ADMIN", "courses");
  const owner = (await getSession())?.role === "ADMIN";
  const { courses, teachers } = await getData();
  const sp = await searchParams;
  const error = sp.error ? ERRORS[sp.error] : null;
  const editing = sp.edit ? courses.find((c) => c.id === sp.edit) : null;

  return (
    <div>
      <PageHeader
        title="Courses"
        subtitle={`${courses.length} course${courses.length === 1 ? "" : "s"}`}
        action={
          <HeaderActions
            primary={
            <AddPanel title="Add a course" label="Add course" notice={error && <Alert tone="error">{error}</Alert>} subtitle="The course code for roll numbers is set automatically" id="add" open={Boolean(error) && sp.error !== "inuse"}>
          <form action={createCourse} className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required>
              <Input name="title" required minLength={2} maxLength={80} />
            </Field>
            <div className="hidden sm:block" />
            <CourseDates />
            <div className="sm:col-span-2">
              <Field label="Description" required>
                <textarea maxLength={2000}
                  name="description"
                  rows={3}
                  required
                  placeholder="Describe the course"
                  className="w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-200"
                />
              </Field>
            </div>
            <div className="form-end">
              <AskButton ask="Add this course?" yes="Yes, add course" review note="It also shows on the website.">Add course</AskButton>
            </div>
          </form>
        </AddPanel>
            }
          >
            {owner && <Link href="/admin/courses/join" className="btn-row"><Merge className="h-4 w-4" aria-hidden="true" /> Join courses</Link>}
            <MoreMenu title="More course actions">
              <AddPanel title="Download the course list" label="Download list" icon="download">
        <div className="p-5">
          <DownloadForm action="/api/export/courses" fields={[]} />
        </div>
      </AddPanel>
              <ImportPanel kind="courses" label="Import courses" />
            </MoreMenu>
          </HeaderActions>
        }
      />

      {editing && (
        <AddPanel key={editing.id} title="Edit course" subtitle={`${editing.title}, code ${editing.code ?? "not set"}`} back="/admin/courses" notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={updateCourse} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={editing.id} />
            <Field label="Title" required>
              <Input name="title" defaultValue={editing.title} required minLength={2} maxLength={80} />
            </Field>
            <Field label="Assign teacher" hint="With several batches, choose the teacher of each batch on its course page">
              <Select name="teacherId" defaultValue={editing.teacherId ?? ""}>
                <option value="">Unassigned</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.user.name}</option>
                ))}
              </Select>
            </Field>
            <CourseDates
              defaultStart={editing.startDate ? dateInputValue(editing.startDate) : ""}
              defaultEnd={editing.endDate ? dateInputValue(editing.endDate) : ""}
              fallbackMonths={editing.durationMonths}
            />
            <div className="sm:col-span-2">
              <Field label="Description" required>
                <textarea maxLength={2000}
                  name="description"
                  rows={3}
                  required
                  defaultValue={editing.description ?? ""}
                  placeholder="Describe the course"
                  className="w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-200"
                />
              </Field>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-base text-slate-700">
              <input
                type="checkbox"
                name="active"
                defaultChecked={editing.active}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Active course
            </label>
            <div className="form-end">
              <AskButton ask="Save these changes?" yes="Yes, save" review note="The course page on the website changes too.">Save changes</AskButton>
            </div>
          </form>
        </AddPanel>
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {sp.created === "1" && <Alert tone="success">Course created successfully.</Alert>}
      {sp.updated === "1" && <Alert tone="success">Course updated successfully.</Alert>}

      <Card>
        <CardHeader title="All courses" />
        <Table wide head={["Course", "Duration", "Teacher", "Batches", "Students", "Actions"]}>
          {courses.map((c) => {
            const running = c.batches.filter((b) => b.status === "ACTIVE");
            const inBatches = running.reduce((n, b) => n + b._count.students, 0);
            const free = running.some((b) => b.seats == null) ? null : running.reduce((n, b) => n + Math.max(0, (b.seats ?? 0) - b._count.students), 0);
            const teachersNow = [...new Set(running.flatMap((b) => b.teachers.map((t) => t.teacher.user.name)))];
            return (
            <tr key={c.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link href={`/admin/courses/${c.id}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">{c.title}</Link>
                <p className="text-sm  text-slate-500">Code: {c.code ?? "not set"}</p>
                {c.description && <p className="line-clamp-1 text-sm text-slate-500">{c.description.replace(/[#*_]+/g, "").trim()}</p>}
              </td>
              <td className="px-4 py-3 text-slate-600">
                <p>{c.durationMonths} {c.durationMonths === 1 ? "month" : "months"}</p>
                {(c.startDate || c.endDate) && (
                  <p className="whitespace-nowrap text-sm text-slate-500">
                    {c.startDate ? formatDate(c.startDate) : "?"} – {c.endDate ? formatDate(c.endDate) : "?"}
                  </p>
                )}
              </td>
              <td className="px-4 py-3 text-slate-600">{teachersNow.length ? teachersNow.map((n) => <span key={n} className="block lg:whitespace-nowrap">{n}</span>) : c.teacher?.user.name ?? <span className="text-amber-800 lg:whitespace-nowrap">No teacher yet</span>}</td>
              <td className="px-4 py-3 whitespace-nowrap"><p>{running.length} running</p><p className="text-sm text-slate-500">{free == null ? "No seat limit" : `${free} free ${free === 1 ? "seat" : "seats"}`}</p></td>
              <td className="px-4 py-3">{inBatches}</td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <Link href={`/admin/courses/${c.id}`} className="btn-row" aria-label={`Batches of ${c.title}`}>Batches</Link>
                  <Link href={`/admin/courses?edit=${c.id}`} className="btn-row" aria-label={`Edit ${c.title}`}>Edit</Link>
                  <MoreMenu compact title={`More for ${c.title}`}>
                    <ConfirmDelete
                      action={deleteCourse}
                      triggerClassName="danger"
                      message={`Delete ${c.title}? This may affect students and teachers.`}
                      fields={<input type="hidden" name="id" value={c.id} />}
                    >
                      <Trash2 aria-hidden="true" /> Delete course
                    </ConfirmDelete>
                  </MoreMenu>
                </div>
              </td>
            </tr>
            );
          })}
          {courses.length === 0 && (
            <tr><td colSpan={6} className="px-4 py-10 text-center text-base text-slate-500">No courses yet.</td></tr>
          )}
        </Table>
      </Card>

    </div>
  );
}
