import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Trash2 } from "lucide-react";
import { AddPanel } from "@/components/add-panel";
import { AskButton } from "@/components/ask";
import { ConfirmDelete } from "@/components/confirm-delete";
import { FilterTable } from "@/components/filter-table";
import { Alert, Badge, Card, CardHeader, Field, Input, PageHeader, Select, StatCard, Table } from "@/components/ui";
import { DAYS, DAY_NAMES, batchesOf, clash, whenText, type CourseBatch } from "@/lib/batches";
import { getSession } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { cn, dateInputValue, formatCurrency, formatDate } from "@/lib/utils";
import { addToBatch, deleteBatch, moveStudent, saveBatch, setBatchStatus } from "./actions";

const ERRORS: Record<string, string> = {
  name: "Write a batch name of at least 2 letters, like Morning or Evening.",
  taken: "This course already has a batch with this name.",
  time: "Pick a start and an end time. The end must be after the start.",
  dates: "Check the dates. The end date cannot be before the start date.",
  seats: "Seats must be a whole number from 1, or empty for no limit.",
  fee: "Write the fee as a number, like 3000, or leave it empty.",
  teacher: "Choose a teacher from the list.",
  busy: "This teacher already has a running batch at that time. Choose another teacher or another time.",
  inuse: "This batch has students or records, so it cannot be deleted. Mark it completed instead.",
  last: "A course needs at least one batch.",
  target: "Choose another running batch of this course.",
  from: "The move date cannot be before the student joined this batch.",
  full: "That batch is full. Choose a batch with a free seat.",
  student: "Choose an active student.",
  already: "This student is already in this batch.",
};

type Search = Partial<Record<"add" | "edit" | "batch" | "move" | "adding" | "error" | "saved" | "status" | "deleted" | "moved" | "added" | "joined", string>>;

/** Students against seats: a thin bar, so a full batch shows at a glance. */
function Seats({ b }: { b: CourseBatch }) {
  if (b.seats == null) {
    return <div data-sort-value={b.count}><p className="font-semibold tabular-nums text-slate-900">{b.count}</p><p className="text-sm text-slate-500">No seat limit</p></div>;
  }
  const done = b.status !== "ACTIVE";
  const over = b.count - b.seats;
  const pct = Math.min(100, Math.round((b.count / Math.max(1, b.seats)) * 100));
  return (
    <div data-sort-value={b.count} className="min-w-28">
      <p className="tabular-nums"><span className="font-semibold text-slate-900">{b.count}</span> <span className="text-slate-500">of {b.seats}</span></p>
      <div role="meter" aria-label={`Seats used in ${b.name}`} aria-valuemin={0} aria-valuemax={b.seats} aria-valuenow={Math.min(b.count, b.seats)} aria-valuetext={`${b.count} of ${b.seats} seats`} className="mt-1.5 h-1.5 w-full max-w-32 overflow-hidden rounded-full bg-slate-200">
        <div className={cn("h-full rounded-full", done ? "bg-slate-400" : b.full ? "bg-red-600" : "bg-brand-600")} style={{ width: `${pct}%` }} />
      </div>
      <p className={cn("mt-1 text-sm", !done && b.full ? "font-medium text-red-700" : "text-slate-500")}>
        {over > 0 ? `${over} over the limit` : b.full ? "Full" : `${b.seats - b.count} free`}
      </p>
    </div>
  );
}

export default async function CourseBatchesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  await requireUser("ADMIN", "courses");
  await connection();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const course = await prisma.course.findUnique({ where: { id }, select: { id: true, title: true, code: true, active: true } });
  if (!course) notFound();
  const [batches, teachers, owner] = await Promise.all([
    batchesOf(id),
    prisma.teacher.findMany({ orderBy: { user: { name: "asc" } }, select: { id: true, user: { select: { name: true } }, batches: { where: { toDate: null, batch: { status: "ACTIVE" } }, select: { batch: { select: { id: true, name: true, days: true, startTime: true, endTime: true, course: { select: { title: true } } } } } } } }),
    getSession().then((s) => s?.role === "ADMIN"),
  ]);
  const here = `/admin/courses/${id}`;
  const error = sp.error ? ERRORS[sp.error] : undefined;
  const editing = sp.edit ? batches.find((b) => b.id === sp.edit) : undefined;
  const adding = sp.add === "1";
  const open = sp.batch ? batches.find((b) => b.id === sp.batch) : undefined;
  const members = open
    ? await prisma.batchStudent.findMany({ where: { batchId: open.id, leftAt: null }, orderBy: { student: { user: { name: "asc" } } }, include: { student: { select: { id: true, admissionNo: true, user: { select: { name: true, phone: true } } } } } })
    : [];
  const moving = sp.move ? members.find((m) => m.id === sp.move) : undefined;
  const addingStudent = open && sp.adding === "1";
  const candidates = addingStudent
    ? await prisma.student.findMany({ where: { exitReason: null, batches: { none: { batchId: open.id, leftAt: null } } }, orderBy: [{ user: { name: "asc" } }], select: { id: true, admissionNo: true, courseId: true, course: { select: { title: true } }, user: { select: { name: true } } } })
    : [];
  const running = batches.filter((b) => b.status === "ACTIVE");
  const students = running.reduce((n, b) => n + b.count, 0);
  const free = running.some((b) => b.free == null) ? null : running.reduce((n, b) => n + (b.free ?? 0), 0);
  // A room used by two running batches at the same time: shown, not blocked.
  const roomClash = (b: CourseBatch) => b.room && b.status === "ACTIVE" ? running.find((o) => o.id !== b.id && o.room && o.room.toLowerCase() === b.room!.toLowerCase() && clash(o, b)) : undefined;
  const mayDelete = (b: CourseBatch) => b.count === 0 && b.records === 0 && batches.length > 1;

  // The open batch's students: a move needs a second running batch; the fee column only when a fee is set.
  const canMove = Boolean(open && open.status === "ACTIVE" && running.length > 1);
  const showFee = Boolean(open && (open.fee != null || members.some((m) => m.fee != null)));
  const studentHead = ["Student", "Joined", ...(showFee ? ["Monthly fee"] : []), ...(canMove ? ["Actions"] : [])];
  const studentRows = members.map((m) => (
    <tr key={m.id} data-search={`${m.student.user.name} ${m.student.admissionNo}`} className="hover:bg-slate-50">
      <td className="px-4 py-3"><p className="font-medium text-slate-900">{m.student.user.name}</p><p className="text-sm tabular-nums text-slate-500">{m.student.admissionNo}</p></td>
      <td className="px-4 py-3 whitespace-nowrap">{formatDate(m.joinedAt)}</td>
      {showFee && <td className="px-4 py-3 whitespace-nowrap tabular-nums">{m.fee != null ? formatCurrency(m.fee) : open?.fee != null ? <>{formatCurrency(open.fee)}<span className="block text-sm text-slate-500">Batch fee</span></> : <span className="text-slate-500">Not set</span>}</td>}
      {canMove && open && <td className="px-4 py-3"><Link href={`${here}?batch=${open.id}&move=${m.id}`} scroll={false} className="btn-row" aria-label={`Move ${m.student.user.name}`}>Move</Link></td>}
    </tr>
  ));

  const form = (b?: CourseBatch) => {
    const busy = (t: (typeof teachers)[number]) => b && t.batches.some((x) => x.batch.id !== b.id && clash(x.batch, b));
    return (
      <form action={saveBatch} className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="courseId" value={id} />
        {b && <input type="hidden" name="id" value={b.id} />}
        <Field label="Batch name" required hint="Like Morning, Evening or Weekend"><Input name="name" defaultValue={b?.name} minLength={2} maxLength={60} required /></Field>
        <Field label="Room"><Input name="room" defaultValue={b?.room ?? ""} maxLength={40} placeholder="Like Lab 1" /></Field>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 font-semibold text-slate-800">Days</legend>
          <div className="flex flex-wrap gap-x-5">
            {DAYS.map((d) => <label key={d} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="checkbox" name="days" value={d} defaultChecked={b ? b.days.includes(d) : d !== "Sun"} aria-label={DAY_NAMES[d]} className="h-5 w-5 accent-brand-600" /><span aria-hidden="true">{d}</span></label>)}
          </div>
        </fieldset>
        <Field label="Starts at"><Input name="startTime" type="time" defaultValue={b?.startTime ?? ""} /></Field>
        <Field label="Ends at"><Input name="endTime" type="time" defaultValue={b?.endTime ?? ""} /></Field>
        <Field label="Start date"><Input name="startDate" type="date" defaultValue={b?.startDate ? dateInputValue(b.startDate) : ""} /></Field>
        <Field label="End date"><Input name="endDate" type="date" defaultValue={b?.endDate ? dateInputValue(b.endDate) : ""} /></Field>
        <Field label="Seats" hint="Empty: no limit"><Input name="seats" type="number" min={1} max={10000} step={1} defaultValue={b?.seats ?? ""} /></Field>
        <Field label="Monthly fee" hint="Used when you issue challans. Empty: write it each time"><Input name="fee" type="number" min={0} max={10000000} step="any" defaultValue={b?.fee ?? ""} /></Field>
        <Field label="Teacher" hint="A teacher who already has a batch at the same time cannot be chosen">
          <Select name="teacherId" defaultValue={b?.teacher?.id ?? ""}>
            <option value="">No teacher yet</option>
            {teachers.map((t) => <option key={t.id} value={t.id} disabled={Boolean(busy(t))}>{t.user.name}{busy(t) ? ", busy at this time" : ""}</option>)}
          </Select>
        </Field>
        {b && <Field label="New teacher from" hint="Only used when the teacher changes. Old records keep the old teacher"><Input name="teacherFrom" type="date" defaultValue={dateInputValue()} /></Field>}
        <div className="form-end"><AskButton ask={b ? "Save the changes to this batch?" : "Add this batch?"} yes={b ? "Yes, save" : "Yes, add batch"} review>{b ? "Save changes" : "Add batch"}</AskButton></div>
      </form>
    );
  };

  return (
    <div>
      <Link href="/admin/courses" className="mb-3 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Courses</Link>
      <PageHeader
        title={course.title}
        subtitle={`${running.length} running ${running.length === 1 ? "batch" : "batches"}${course.code ? `, code ${course.code}` : ""}`}
        action={<AddPanel title="Add a batch" subtitle={course.title} label="Add batch" id="add" open={adding} notice={adding && error && <Alert tone="error">{error}</Alert>}>{form()}</AddPanel>}
      />
      {error && !editing && !adding && !moving && !addingStudent && <Alert tone="error">{error}</Alert>}
      {sp.saved && <Alert tone="success">Batch saved.</Alert>}
      {sp.status && <Alert tone="success">{sp.status === "done" ? "Batch marked completed. Its records are kept, and no new attendance or challans are added to it." : "Batch is running again."}</Alert>}
      {sp.deleted && <Alert tone="success">Batch deleted.</Alert>}
      {sp.joined && <Alert tone="success">Courses joined. Each one is now a batch below, with its students and records. Set days, times and seats with Edit.</Alert>}
      {sp.moved && <Alert tone="success">Student moved. Old attendance, results and challans stay with the old batch.</Alert>}
      {sp.added && <Alert tone="success">Student added to the batch.</Alert>}

      <div className="mb-5 grid grid-cols-3">
        <StatCard label="Running batches" value={running.length} />
        <StatCard label="Students" value={students} />
        <StatCard label="Free seats" value={free == null ? "No limit" : free} />
      </div>

      <Card>
        <CardHeader title="Batches" subtitle="Open a batch to see its students. Days, time, teacher, seats and fee are changed with Edit" />
        <Table head={["Batch", "When", "Teacher", "Students", "Fee", "Actions"]}>
          {batches.map((b) => {
            const shared = roomClash(b);
            const done = b.status !== "ACTIVE";
            const isOpen = b.id === open?.id;
            return (
              <tr key={b.id} className={cn(isOpen ? "bg-brand-50" : "hover:bg-slate-50", done && "text-slate-500")}>
                <td className={cn("px-4 py-3", isOpen && "shadow-[inset_3px_0_0_var(--color-brand-600)]")}>
                  <Link href={`${here}?batch=${b.id}#students`} aria-current={isOpen ? "true" : undefined} className={cn("font-semibold hover:text-brand-700 hover:underline", done ? "text-slate-600" : "text-slate-900")}>{b.name}</Link>
                  {done && <span className="mt-0.5 block"><Badge tone="gray">Completed</Badge></span>}
                  {b.room && <p className="text-sm text-slate-500">Room {b.room}</p>}
                  {shared && <p className="text-sm text-amber-800">Room also used by {shared.name} at this time</p>}
                </td>
                <td className="px-4 py-3">
                  {b.days.length || b.startTime
                    ? <span className={done ? undefined : "text-slate-700"}>{whenText(b)}</span>
                    : done ? <span>No time set</span> : <Link href={`${here}?edit=${b.id}`} scroll={false} className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">Set days and time</Link>}
                  {(b.startDate || b.endDate) && <span className="block text-sm text-slate-500">{b.startDate ? formatDate(b.startDate) : "?"} to {b.endDate ? formatDate(b.endDate) : "?"}</span>}
                </td>
                <td className="px-4 py-3">
                  {b.teacher
                    ? b.teacher.user.name
                    : done ? <span>No teacher</span> : <><span className="text-amber-800">No teacher yet</span><Link href={`${here}?edit=${b.id}`} scroll={false} className="block text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800" aria-label={`Choose a teacher for ${b.name}`}>Choose teacher</Link></>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap" data-sort-value={b.count}><Seats b={b} /></td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">{b.fee != null ? formatCurrency(b.fee) : <span className="text-slate-500">Not set</span>}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`${here}?batch=${b.id}#students`} className="btn-row" aria-label={`Students of ${b.name}`}>Students</Link>
                    <Link href={`${here}?edit=${b.id}`} scroll={false} className="btn-row" aria-label={`Edit ${b.name}`}>Edit</Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      </Card>

      {open && (
        <section id="students" aria-label={`Students in ${open.name}`} className="mt-6 scroll-mt-20"><Card>
          <CardHeader
            title={`Students in ${open.name}`}
            subtitle={`${open.count}${open.seats != null ? ` of ${open.seats} seats` : open.count === 1 ? " student" : " students"}, ${whenText(open)}${open.status === "ACTIVE" && running.length === 1 && members.length > 0 ? ". To move students, add a second batch first" : ""}`}
            action={open.status === "ACTIVE" && <Link href={`${here}?batch=${open.id}&adding=1`} scroll={false} className="btn-row">Add student</Link>}
          />
          {members.length === 0
            ? <p className="px-5 pb-8 pt-2 text-slate-600">No students in this batch yet.{open.status === "ACTIVE" && " Add one with Add student, or move one here from another batch."}</p>
            : members.length > 8
              ? <FilterTable head={studentHead} label={`Search ${open.name} by name or roll number`}>{studentRows}</FilterTable>
              : <Table head={studentHead}>{studentRows}</Table>}
        </Card></section>
      )}

      {editing && (
        <AddPanel key={editing.id} title={`Edit ${editing.name}`} subtitle={course.title} back={here} notice={error && <Alert tone="error">{error}</Alert>}>
          {form(editing)}
          <section aria-labelledby="batch-status" className="mx-5 mb-8 mt-2 rounded-xl border border-slate-200 p-4 sm:mx-7">
            <h3 id="batch-status" className="font-semibold text-slate-900">{editing.status === "ACTIVE" ? "Finish this batch" : "This batch is completed"}</h3>
            <p className="mt-1 text-slate-600">
              {editing.status === "ACTIVE"
                ? "Mark it completed when its classes end. Its students and records are kept, and no new attendance or challans can be added to it."
                : "Open it again to add attendance and challans to it."}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <form action={setBatchStatus}>
                <input type="hidden" name="id" value={editing.id} /><input type="hidden" name="status" value={editing.status === "ACTIVE" ? "COMPLETED" : "ACTIVE"} />
                <AskButton variant="secondary" ask={editing.status === "ACTIVE" ? `Mark ${editing.name} as completed?` : `Open ${editing.name} again?`} yes="Yes" note={editing.status === "ACTIVE" ? "Its students and records are kept. No new attendance or challans can be added to it." : undefined}>{editing.status === "ACTIVE" ? "Mark as completed" : "Open again"}</AskButton>
              </form>
              {mayDelete(editing) && (
                <ConfirmDelete action={deleteBatch} message={`Delete ${editing.name}? It has no students or records.`} triggerClassName="btn-row text-rose-700 hover:border-rose-600 hover:text-rose-800" fields={<input type="hidden" name="id" value={editing.id} />}><Trash2 className="h-4 w-4" aria-hidden="true" /> Delete batch</ConfirmDelete>
              )}
            </div>
            {!mayDelete(editing) && editing.status === "ACTIVE" && batches.length > 1 && <p className="mt-2 text-sm text-slate-500">A batch with students or records cannot be deleted.</p>}
          </section>
        </AddPanel>
      )}

      {moving && open && (
        <AddPanel key={moving.id} title={`Move ${moving.student.user.name}`} subtitle={`Now in ${open.name}`} back={`${here}?batch=${open.id}`} notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={moveStudent} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="memberId" value={moving.id} />
            <Field label="Move to" required>
              <Select name="to" required defaultValue="">
                <option value="" disabled>Choose a batch</option>
                {running.filter((b) => b.id !== open.id).map((b) => <option key={b.id} value={b.id} disabled={b.full}>{b.name}, {whenText(b)}{b.full ? ", full" : b.free != null ? `, ${b.free} free` : ""}</option>)}
              </Select>
            </Field>
            <Field label="From" required hint="Records before this day stay with the old batch"><Input name="from" type="date" defaultValue={dateInputValue()} min={dateInputValue(moving.joinedAt)} required /></Field>
            <div className="form-end"><AskButton ask={`Move ${moving.student.user.name}?`} yes="Yes, move" note="The new batch fee starts from the next challan.">Move student</AskButton></div>
          </form>
        </AddPanel>
      )}

      {addingStudent && open && (
        <AddPanel key={`add-${open.id}`} title={`Add a student to ${open.name}`} subtitle={course.title} back={`${here}?batch=${open.id}`} notice={error && <Alert tone="error">{error}</Alert>}>
          <form action={addToBatch} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="batchId" value={open.id} />
            <Field label="Student" required hint="A student of this course moves here. A student of another course joins this batch too, with a separate fee">
              <Select name="studentId" required defaultValue="">
                <option value="" disabled>Choose a student</option>
                {candidates.map((s) => <option key={s.id} value={s.id}>{s.user.name}, {s.admissionNo}{s.courseId !== id ? `, ${s.course?.title ?? "no course"}` : ""}</option>)}
              </Select>
            </Field>
            <Field label="Monthly fee for this student" hint="Empty: the batch fee"><Input name="fee" type="number" min={0} max={10000000} step="any" /></Field>
            {open.full && (owner
              ? <label className="flex min-h-11 cursor-pointer items-center gap-3 sm:col-span-2"><input type="checkbox" name="extra" value="yes" className="h-5 w-5 accent-brand-600" />The batch is full. Add as an extra seat</label>
              : <p className="text-amber-800 sm:col-span-2">This batch is full. Only the owner of the portal can add an extra student.</p>)}
            <div className="form-end"><AskButton ask="Add this student to the batch?" yes="Yes, add">Add student</AskButton></div>
          </form>
        </AddPanel>
      )}
    </div>
  );
}
