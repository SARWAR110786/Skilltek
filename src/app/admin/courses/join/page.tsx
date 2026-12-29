import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { AskButton } from "@/components/ask";
import { Alert, Badge, Button, Card, CardHeader, Field, PageHeader, Select, Table } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { TOTAL_NAMES, joinPreview, joinableCourses, recentJoins, type Totals } from "@/lib/course-join";
import { requireUser } from "@/lib/guard";
import { formatCurrency, formatDate } from "@/lib/utils";
import { joinCoursesAction, undoJoinAction } from "./actions";

type Search = { target?: string; join?: string | string[]; problem?: string; error?: string; undone?: string };
const cell = "px-4 py-3";
const SHOWN: (keyof Totals)[] = ["students", "attendance", "quizzes", "assignments", "assessments", "results", "challans", "billed", "paid"];
const value = (k: keyof Totals, v: number) => (k === "billed" || k === "paid" ? formatCurrency(v) : v.toLocaleString("en-PK"));

/** Join old courses (one per time slot) into one course with a batch for each. Only the owner can do it. */
export default async function JoinCoursesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  await requireUser("ADMIN", "courses");
  const owner = (await getSession())?.role === "ADMIN";
  const sp = await searchParams, join = [sp.join ?? []].flat().filter(Boolean);
  const [courses, recent] = await Promise.all([joinableCourses(), recentJoins()]);
  const preview = sp.target && join.length ? await joinPreview(sp.target, join) : null;

  if (!owner) {
    return (
      <div>
        <PageHeader title="Join courses" subtitle="Make old courses the batches of one course" />
        <Alert tone="info">Only the owner of the account can join courses.</Alert>
      </div>
    );
  }
  return (
    <div>
      <Link href="/admin/courses" className="mb-3 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Courses</Link>
      <PageHeader title="Join courses" subtitle="Make old courses, like CIT Evening and CIT Night, batches of one course" />
      {sp.problem && <Alert tone="error">{sp.problem}</Alert>}
      {sp.error === "choose" && <Alert tone="error">Choose the main course and at least one course to join into it.</Alert>}
      {sp.undone && <Alert tone="success">The join was undone. The course, its students and its records are back as they were.</Alert>}

      <Card className="mb-5">
        <CardHeader title="1. Choose the courses" subtitle="Nothing changes until you press Join on the next step" />
        <form method="get" className="grid gap-5 p-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <Field label="Main course" hint="It keeps its name, students and records">
            <Select name="target" defaultValue={sp.target ?? ""} required>
              <option value="">Select a course</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Courses to join into it</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {courses.map((c) => (
                <label key={c.id} className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 ${c.joinable ? "cursor-pointer border-slate-200 hover:bg-slate-50" : "border-slate-100 text-slate-400"}`}>
                  <input type="checkbox" name="join" value={c.id} defaultChecked={join.includes(c.id)} disabled={!c.joinable} className="h-5 w-5 accent-brand-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.title}</span>
                    <span className="text-sm text-slate-500">{c.joinable ? `${c.students} student${c.students === 1 ? "" : "s"}` : "Has more than one batch"}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="lg:col-span-2"><Button type="submit" variant="secondary">Show what will happen</Button></div>
        </form>
      </Card>

      {preview && (
        <Card className="mb-5">
          <CardHeader title={`2. Join into ${preview.target.title}`} subtitle="Each course becomes a batch. These totals are checked again after the join; if one differs, nothing changes" />
          {preview.problem && <div className="px-5 pt-4"><Alert tone="error">{preview.problem}</Alert></div>}
          <Table head={["Course", "Becomes the batch", ...SHOWN.map((k) => TOTAL_NAMES[k])]}>
            {preview.parts.map((p) => (
              <tr key={p.id}>
                <td className={`${cell} font-medium text-slate-800`}>{p.title}</td>
                <td className={cell}><Badge tone="blue">{p.batchName}</Badge></td>
                {SHOWN.map((k) => <td key={k} className={`${cell} whitespace-nowrap tabular-nums text-slate-700`}>{value(k, p.totals[k])}</td>)}
              </tr>
            ))}
          </Table>
          <ul className="list-disc space-y-1 px-9 py-4 text-slate-600">
            <li>Logins, roll numbers and challan numbers stay the same. Each batch keeps its teacher, seats and fee.</li>
            <li>The old courses are hidden. Set days, times and seats later in Edit batch.</li>
            <li>You can undo the join for 30 days.</li>
            {preview.target.openWork > 0 && <li>{preview.target.openWork} piece{preview.target.openWork === 1 ? "" : "s"} of work made for all batches of {preview.target.title} will also be for the joined batches.</li>}
          </ul>

          {!preview.problem && (
            <form action={joinCoursesAction} className="border-t border-slate-100 p-5">
              <input type="hidden" name="target" value={preview.target.id} />
              {preview.parts.map((p) => <input key={p.id} type="hidden" name="join" value={p.id} />)}
              {preview.repeats.length > 0 && (
                <div className="mb-5">
                  <h3 className="mb-1 font-semibold text-slate-800">Possible repeats</h3>
                  <p className="mb-3 text-slate-600">These students may be the same person. The join keeps both, each with their own login. If they are the same person, sort it out after the join.</p>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left">
                      <tbody className="divide-y divide-slate-100">
                        {preview.repeats.map((r, i) => (
                          <tr key={i}><td className={cell}>{r.a}</td><td className={cell}>{r.b}</td><td className={`${cell} text-slate-500`}>{r.why}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" name="checked" required className="h-5 w-5 accent-brand-600" />I have looked at these. Keep them as separate students.</label>
                </div>
              )}
              <AskButton ask={`Join ${preview.parts.map((p) => p.title).join(", ")} into ${preview.target.title}?`} note="Everything moves together. You can undo it for 30 days." yes="Yes, join">Join courses</AskButton>
            </form>
          )}
        </Card>
      )}

      <Card>
        <CardHeader title="Recent joins" subtitle="Undo puts the course, its batch, students and records back" />
        <Table head={["Course", "Joined into", "When", "Undo until", ""]}>
          {recent.map((r) => (
            <tr key={r.batchId}>
              <td className={`${cell} font-medium text-slate-800`}>{r.from.title}</td>
              <td className={cell}><Link href={`/admin/courses/${r.into.id}`} className="text-brand-700 hover:underline">{r.into.title}</Link>, batch {r.batch}</td>
              <td className={`${cell} text-slate-600`}>{formatDate(r.at)}</td>
              <td className={`${cell} text-slate-600`}>{formatDate(r.until)}</td>
              <td className={`${cell} text-right`}>
                <form action={undoJoinAction}>
                  <input type="hidden" name="batch" value={r.batchId} />
                  <AskButton variant="secondary" size="sm" ask={`Undo joining ${r.from.title}?`} note={`${r.from.title} becomes its own course again, with its students and records.`} yes="Yes, undo">Undo</AskButton>
                </form>
              </td>
            </tr>
          ))}
          {recent.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No joins in the last 30 days.</td></tr>}
        </Table>
      </Card>
    </div>
  );
}
