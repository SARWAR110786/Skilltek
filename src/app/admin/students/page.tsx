import { CourseBatchSelect } from "@/components/course-batch-select";
import { OPEN_COURSE, batchChoices } from "@/lib/batches";
import { requireUser } from "@/lib/guard";
import { AskButton } from "@/components/ask";
import Link from "next/link";
import { AddPanel } from "@/components/add-panel";
import { connection } from "next/server";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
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
  Select,
  Table,
  Toolbar,
} from "@/components/ui";
import { DownloadForm } from "@/components/download-form";
import { NumericInput } from "@/components/numeric-input";
import { StudentsAutoSearch } from "@/components/students-auto-search";
import { CourseFilterSelect } from "@/components/course-filter-select";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import {
  STUDENT_STATUS_ACTIVE,
  STUDENT_STATUS_DROPOUT,
  STUDENT_STATUS_INACTIVE,
  STUDENT_STATUS_PASSOUT,
  studentStatusLabel,
  studentStatusTone,
  studentStatusValue,
} from "@/lib/student-status";
import { createStudent, deleteStudent, updateStudent, importStudents } from "./actions";

export const instant = false;

async function getData(courseId?: string, search?: string) {
  await connection();
  const query = search?.trim();

  const where: Prisma.StudentWhereInput | undefined = query
    ? {
        ...(courseId ? { courseId } : {}),
        OR: [
          { admissionNo: { contains: query, mode: "insensitive" } },
          { cnic: { contains: query, mode: "insensitive" } },
          { guardianName: { contains: query, mode: "insensitive" } },
          { guardianPhone: { contains: query, mode: "insensitive" } },
          { user: { name: { contains: query, mode: "insensitive" } } },
          { user: { email: { contains: query, mode: "insensitive" } } },
          { user: { phone: { contains: query, mode: "insensitive" } } },
          { course: { title: { contains: query, mode: "insensitive" } } },
        ],
      }
    : courseId
      ? { courseId }
      : undefined;

  const [students, courses] = await Promise.all([
    prisma.student.findMany({
      where,
      orderBy: { admissionDate: "desc" },
      include: {
        user: true,
        course: { include: { teacher: { include: { user: true } } } },
      },
    }),
    prisma.course.findMany({ where: OPEN_COURSE, orderBy: { title: "asc" } }),
  ]);
  return { students, courses, choices: await batchChoices() };
}

const ERRORS: Record<string, string> = {
  required: "Please fill in all required fields.",
  name: "Enter a valid full name (2–80 characters).",
  invalidEmail: "Enter a valid email address.",
  email: "A user with that email already exists.",
  password: "Password must be between 6 and 72 characters.",
  phone: "Enter a valid 11-digit phone number, e.g. 0300-1234567.",
  cnic: "Enter a valid 13-digit CNIC in the format XXXXX-XXXXXXX-X, e.g. 41409-1234567-1.",
  gender: "Select a gender.",
  course: "Select a valid course.",
  guardian: "Enter a valid guardian name (2–80 characters).",
  guardianPhone: "Enter a valid 11-digit phone number, e.g. 0300-7654321.",
  address: "Address must be 200 characters or fewer.",
  nofile: "Please choose a CSV file to upload.",
  bigfile: "CSV file is too large (max 2 MB).",
  csvempty: "The CSV has no data rows. Add students below the header row.",
  csvheader: 'The CSV header must include at least "Name" and "Email" columns.',
  csvbig: "Too many rows — import up to 300 students at a time.",
  inuse:
    "This student has attendance, fee, quiz or assignment records, so they can't be deleted. Set their status to Dropout or Passout instead — their history is kept.",
};

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    course?: string;
    q?: string;
    created?: string;
    updated?: string;
    edit?: string;
    imported?: string;
    skipped?: string;
    errors?: string;
  }>;
}) {
  await requireUser("ADMIN", "students");
  const sp = await searchParams;
  const courseFilter = sp.course ?? "";
  const query = (sp.q ?? "").trim();
  const { students, courses, choices } = await getData(
    courseFilter || undefined,
    query || undefined,
  );
  const activeCourse = courses.find((c) => c.id === courseFilter);
  const error = sp.error ? ERRORS[sp.error] : null;
  const editing = sp.edit
    ? students.find((s) => s.id === sp.edit) ?? null
    : null;
  const editingBatch = editing?.courseId
    ? (await prisma.batchStudent.findFirst({ where: { studentId: editing.id, leftAt: null, batch: { courseId: editing.courseId } }, select: { batchId: true } }))?.batchId
    : undefined;

  return (
    <div>
      <PageHeader
        title={activeCourse ? `Students, ${activeCourse.title}` : "Students"}
        subtitle={`${students.length} enrolled student${students.length === 1 ? "" : "s"}${activeCourse ? ` in this course` : ""}${query ? ` matching "${query}"` : ""}`}
        action={
          <HeaderActions
            primary={
            <AddPanel title="Add a student" label="Add student" subtitle="This also makes the login" notice={error && <Alert tone="error">{error}</Alert>} id="add" open={Boolean(error) && sp.error !== "inuse"}>
          {courses.length === 0 && (
            <div className="px-5 pt-4">
              <Alert tone="info">
                No courses exist yet.{" "}
                <Link href="/admin/courses" className="font-semibold underline">
                  Create a course
                </Link>{" "}
                before adding students.
              </Alert>
            </div>
          )}
          <form action={createStudent} className="grid gap-4 sm:grid-cols-2">
            <h3 className="form-part">Student</h3>
            <Field label="Full name" required>
              <Input name="name" required minLength={2} maxLength={80} autoComplete="name" placeholder="e.g. Ali Khan" />
            </Field>
            <Field label="CNIC" hint="Leave it empty if the student has none.">
              <NumericInput
                mode="cnic"
                name="cnic"
                maxLength={15}
                pattern="[0-9]{5}-?[0-9]{7}-?[0-9]"
                title="Enter a 13-digit CNIC, e.g. 41409-1234567-1."
                placeholder="41409-1234567-1"
              />
            </Field>
            <Field label="Phone" required>
              <NumericInput
                mode="phone"
                name="phone"
                required
                minLength={7}
                maxLength={20}
                pattern="[0-9+\(\)\-\s]{7,20}"
                title="Digits only (7–20); +, -, spaces and parentheses allowed."
                autoComplete="tel"
                placeholder="0300-1234567"
              />
            </Field>
            <Field label="Gender" required>
              <Select name="gender" defaultValue="" required>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </Select>
            </Field>
            <Field label="Address" hint="Optional.">
              <Input name="address" maxLength={200} autoComplete="street-address" placeholder="House 12, Lahore" />
            </Field>
            <h3 className="form-part">Course</h3>
            <CourseBatchSelect courses={courses.map((c) => ({ id: c.id, title: c.title }))} batches={choices} course={courseFilter} disabled={courses.length === 0} />
            <Field
              label="Status"
              hint="Inactive only stops the login for now. Dropout and passout are permanent and leave attendance."
              required
            >
              <Select name="status" defaultValue={STUDENT_STATUS_ACTIVE} required>
                <option value={STUDENT_STATUS_ACTIVE}>Active</option>
                <option value={STUDENT_STATUS_INACTIVE}>Inactive (temporary)</option>
                <option value={STUDENT_STATUS_DROPOUT}>Dropout</option>
                <option value={STUDENT_STATUS_PASSOUT}>Passout</option>
              </Select>
            </Field>
            <h3 className="form-part">Guardian</h3>
            <Field label="Guardian name" required>
              <Input name="guardianName" required minLength={2} maxLength={80} placeholder="e.g. Mr. Khan" />
            </Field>
            <Field label="Guardian phone" required>
              <NumericInput
                mode="phone"
                name="guardianPhone"
                required
                minLength={7}
                maxLength={20}
                pattern="[0-9+\(\)\-\s]{7,20}"
                title="Digits only (7–20); +, -, spaces and parentheses allowed."
                placeholder="0300-7654321"
              />
            </Field>
            <h3 className="form-part">Login</h3>
            <Field label="Email" required>
              <Input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="student@example.com" />
            </Field>
            <Field label="Password" hint="6–72 characters" required>
              <Input name="password" type="password" minLength={6} maxLength={72} required autoComplete="new-password" placeholder="At least 6 characters" />
            </Field>
            <div className="form-end">
              <AskButton disabled={courses.length === 0} ask="Add this student?" yes="Yes, add student" review note="This makes a login for the student and issues a roll number.">Add student</AskButton>
            </div>
          </form>
        </AddPanel>
            }
          >
            <AddPanel title="Download the student list" label="Download list" subtitle="All courses or one course" icon="download">
        <div className="p-5">
          <DownloadForm
            action="/api/export/students"
            fields={[
              {
                kind: "select",
                name: "course",
                label: "Course",
                defaultValue: courseFilter,
                options: [
                  { value: "", label: "All courses" },
                  ...courses.map((c) => ({ value: c.id, label: c.title })),
                ],
              },
            ]}
          />
        </div>
      </AddPanel>
            <MoreMenu title="More student actions">
              <AddPanel title="Add many students from a file" label="Import students" subtitle="Fill in the CSV template, one student per row, then upload it" icon="upload">
        <div className="flex flex-wrap items-end gap-4 p-5">
          <a
            href="/api/import/students/template"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-medium text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            <Download className="h-4 w-4" /> Download CSV template
          </a>
          <form action={importStudents} className="flex flex-wrap items-end gap-3">
            <Field label="CSV file">
              <input
                type="file"
                name="file"
                accept=".csv,text/csv"
                required
                className="block w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-2 text-base text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-white"
              />
            </Field>
            <AskButton ask="Add all students in this file?" yes="Yes, add them" review>Upload and add students</AskButton>
          </form>
        </div>
      </AddPanel>
            </MoreMenu>
          </HeaderActions>
        }
      />

      {editing && (
        <AddPanel key={editing.id} title="Edit student" subtitle={`${editing.user.name}, roll no ${editing.admissionNo}`} back={`/admin/students${courseFilter ? `?course=${courseFilter}` : ""}${query ? `${courseFilter ? "&" : "?"}q=${encodeURIComponent(query)}` : ""}`} notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={updateStudent} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={editing.id} />
            <h3 className="form-part">Student</h3>
            <Field label="Full name" required>
              <Input name="name" defaultValue={editing.user.name} required minLength={2} maxLength={80} autoComplete="name" />
            </Field>
            <Field label="CNIC" hint="Leave it empty if the student has none.">
              <NumericInput
                mode="cnic"
                name="cnic"
                defaultValue={editing.cnic ?? ""}
                maxLength={15}
                pattern="[0-9]{5}-?[0-9]{7}-?[0-9]"
                title="Enter a 13-digit CNIC, e.g. 41409-1234567-1."
                placeholder="41409-1234567-1"
              />
            </Field>
            <Field label="Phone" required>
              <NumericInput
                mode="phone"
                name="phone"
                defaultValue={editing.user.phone ?? ""}
                required
                minLength={7}
                maxLength={20}
                pattern="[0-9+\(\)\-\s]{7,20}"
                title="Digits only (7–20); +, -, spaces and parentheses allowed."
                autoComplete="tel"
                placeholder="0300-1234567"
              />
            </Field>
            <Field label="Gender" required>
              <Select name="gender" defaultValue={editing.gender ?? ""} required>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </Select>
            </Field>
            <Field label="Address" hint="Optional.">
              <Input name="address" defaultValue={editing.address ?? ""} maxLength={200} autoComplete="street-address" />
            </Field>
            <h3 className="form-part">Course</h3>
            <CourseBatchSelect courses={courses.map((c) => ({ id: c.id, title: c.title }))} batches={choices} course={editing.courseId ?? ""} batch={editingBatch ?? ""} />
            <Field
              label="Status"
              hint="Inactive only stops the login for now. Dropout and passout are permanent and leave attendance."
              required
            >
              <Select
                name="status"
                defaultValue={studentStatusValue(editing.user.status, editing.exitReason)}
                required
              >
                <option value={STUDENT_STATUS_ACTIVE}>Active</option>
                <option value={STUDENT_STATUS_INACTIVE}>Inactive (temporary)</option>
                <option value={STUDENT_STATUS_DROPOUT}>Dropout</option>
                <option value={STUDENT_STATUS_PASSOUT}>Passout</option>
              </Select>
            </Field>
            <h3 className="form-part">Guardian</h3>
            <Field label="Guardian name" required>
              <Input name="guardianName" defaultValue={editing.guardianName ?? ""} required minLength={2} maxLength={80} />
            </Field>
            <Field label="Guardian phone" required>
              <NumericInput
                mode="phone"
                name="guardianPhone"
                defaultValue={editing.guardianPhone ?? ""}
                required
                minLength={7}
                maxLength={20}
                pattern="[0-9+\(\)\-\s]{7,20}"
                title="Digits only (7–20); +, -, spaces and parentheses allowed."
                placeholder="0300-7654321"
              />
            </Field>
            <h3 className="form-part">Login</h3>
            <Field label="Email" required>
              <Input name="email" type="email" defaultValue={editing.user.email} required maxLength={254} autoComplete="email" />
            </Field>
            <Field label="New password" hint="Leave blank to keep current. Otherwise 6–72 characters.">
              <Input name="password" type="password" minLength={6} maxLength={72} autoComplete="new-password" placeholder="At least 6 characters" />
            </Field>
            <div className="form-end">
              <AskButton ask="Save these changes?" yes="Yes, save" review>Save changes</AskButton>
            </div>
          </form>
        </AddPanel>
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {sp.created === "1" && <Alert tone="success">Student created successfully.</Alert>}
      {sp.updated === "1" && <Alert tone="success">Student updated successfully.</Alert>}
      {(sp as { batchfull?: string }).batchfull === "1" && <Alert tone="error">The chosen batch became full just now, so the student was put in the first batch with a free seat. Move them from the course page if needed.</Alert>}
      {sp.imported && (
        <Alert tone={Number(sp.skipped ?? 0) > 0 ? "info" : "success"}>
          Bulk import finished: {sp.imported} student{Number(sp.imported) === 1 ? "" : "s"} created
          {Number(sp.skipped ?? 0) > 0 ? `, ${sp.skipped} row(s) skipped.` : "."}
          {sp.errors ? ` Skipped: ${sp.errors}` : ""}
        </Alert>
      )}


      <Card>
        <CardHeader
          title={activeCourse ? `Students in ${activeCourse.title}` : "All students"}
        />
        <Toolbar>
          <StudentsAutoSearch defaultValue={query} courseFilter={courseFilter || undefined} />
          <CourseFilterSelect courses={courses.map((c) => ({ id: c.id, title: c.title }))} value={courseFilter} />
        </Toolbar>
        <Table head={["Student", "Roll no", "Course", "Teacher", "Guardian", "Status", "Actions"]}>
          {students.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{s.user.name}</p>
                <p className="text-sm text-slate-500">{s.user.email}</p>
                {s.cnic && <p className="text-sm text-slate-500">CNIC: {s.cnic}</p>}
              </td>
              <td className="whitespace-nowrap px-4 py-3  text-sm text-slate-600">{s.admissionNo}</td>
              <td className="px-4 py-3 text-slate-600">{s.course?.title ?? "—"}</td>
              <td className="px-4 py-3 text-slate-600">{s.course?.teacher?.user.name ?? "—"}</td>
              <td className="px-4 py-3 text-slate-600">
                {s.guardianName ?? "—"}
                {s.guardianPhone ? <span className="block text-sm text-slate-500">{s.guardianPhone}</span> : null}
              </td>
              <td className="px-4 py-3">
                <Badge tone={studentStatusTone(s.user.status, s.exitReason)}>
                  {studentStatusLabel(s.user.status, s.exitReason)}
                </Badge>
              </td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <Link
                    href={`/admin/students?edit=${s.id}${courseFilter ? `&course=${courseFilter}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
                    className="btn-row"
                    aria-label={`Edit ${s.user.name}`}
                  >
                    Edit
                  </Link>
                  <MoreMenu compact title={`More for ${s.user.name}`}>
                    <a href={`/verify?roll=${encodeURIComponent(s.admissionNo)}`} target="_blank" rel="noopener"><ShieldCheck aria-hidden="true" /> Open verification page</a>
                    <hr />
                    <ConfirmDelete
                      action={deleteStudent}
                      triggerClassName="danger"
                      message={`Delete ${s.user.name} (${s.admissionNo})? This will remove their login and all records.`}
                      fields={<input type="hidden" name="id" value={s.id} />}
                    >
                      <Trash2 aria-hidden="true" /> Delete student
                    </ConfirmDelete>
                  </MoreMenu>
                </div>
              </td>
            </tr>
          ))}
          {students.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-base text-slate-500">
                {query
                  ? `No students match "${query}".`
                  : "No students yet. Press Add student to begin."}
              </td>
            </tr>
          )}
        </Table>
      </Card>

    </div>
  );
}
