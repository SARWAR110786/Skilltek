"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recorded, type Area } from "@/lib/activity";
import { assessmentAccess, opensAssessment, sheetWhere } from "@/lib/assessments";
import { OPEN_COURSE } from "@/lib/batches";
import { sessionFor } from "@/lib/auth";
import { normalizeRollInput } from "@/lib/certificate";
import { monthName } from "@/lib/challan";
import { nextNumericCourseCode } from "@/lib/course-code";
import { MAX_COURSE_MONTHS, courseMonths } from "@/lib/course-duration";
import { dateOrder, readCsv, readDate, readMoney, readMonthYear } from "@/lib/csv";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/finance";
import { IMPORTS, IMPORT_AREA, headKey, isImportKind, type ImportKind } from "@/lib/import-kinds";
import { prisma } from "@/lib/prisma";
import { guard } from "@/lib/safe-action";
import { formatDate, parseDateInput, todayStart } from "@/lib/utils";
import { normalizeCnic, normalizePhone } from "@/lib/validation";

export type ImportResult = {
  error?: string;
  /** Rows that are new and correct */
  ready?: number;
  /** Rows that are in the portal already */
  already?: number;
  problems?: { line: number; text: string }[];
  dates?: string;
  saved?: number;
};

type Row = { line: number; get: (key: string) => string };
type Plan = { problems: ImportResult["problems"] & object; already: number; ready: number; save: () => Promise<number> };
/** Looks at one row: a text is a problem, "already" and "skip" are left out, anything else is ready to be saved. */
type Left = { readonly left: "already" | "skip" };
type Item<T> = Exclude<T, string | Left>;

const ALREADY: Left = { left: "already" }, SKIP: Left = { left: "skip" };
const accountByEmail = (email: string) => prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { role: true } });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const lower = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const method = (s: string) => PAYMENT_METHODS.find((m) => lower(m) === lower(s)) ?? null;
const day = (d: Date) => formatDate(d);

function sort<T extends object | string>(rows: Row[], check: (r: Row) => T, save: (items: Item<T>[]) => Promise<number>): Plan {
  const problems: Plan["problems"] = [], items: Item<T>[] = [];
  let already = 0;
  for (const r of rows) {
    const v = check(r);
    if (typeof v === "string") problems.push({ line: r.line, text: v });
    else if ("left" in (v as object)) already += (v as Left).left === "already" ? 1 : 0;
    else items.push(v as Item<T>);
  }
  return { problems, already, ready: items.length, save: () => (items.length ? save(items) : Promise.resolve(0)) };
}

/** Finds a student by roll number. Excel turns 0001 into 1, so a plain number is also found without its zeros. */
async function studentFinder(where: object = {}) {
  const all = await prisma.student.findMany({ where, select: { id: true, admissionNo: true, exitReason: true } });
  const exact = new Map(all.map((s) => [s.admissionNo.toUpperCase(), s]));
  const short = new Map<string, (typeof all)[number] | null>();
  for (const s of all) if (/^\d+$/.test(s.admissionNo)) { const k = s.admissionNo.replace(/^0+/, ""); short.set(k, short.has(k) ? null : s); }
  return (roll: string) => exact.get(normalizeRollInput(roll)) ?? (/^\d+$/.test(roll) ? short.get(roll.replace(/^0+/, "")) ?? undefined : undefined);
}

async function plan(kind: ImportKind, rows: Row[], date: (s: string) => string | null, extra: { id: string; userId: string; sheet?: Set<string> }): Promise<Plan | { error: string }> {
  if (kind === "courses") {
    const old = await prisma.course.findMany({ select: { title: true, code: true } });
    const have = new Set(old.map((c) => lower(c.title))), seen = new Set<string>();
    return sort(rows, (r) => {
      const title = r.get("title").replace(/\s+/g, " "), description = r.get("description"), start = date(r.get("start")), end = date(r.get("end"));
      if (title.length < 2 || title.length > 80) return "Write the title (2 to 80 letters).";
      if (have.has(lower(title))) return ALREADY;
      if (seen.has(lower(title))) return `${title} is two times in the file.`;
      if (description.length < 5) return "Write a description.";
      if (!start || !end) return "Check the start date and the end date.";
      const durationMonths = courseMonths(start, end);
      if (!durationMonths || durationMonths > MAX_COURSE_MONTHS) return "The end date must come after the start date, and not more than 5 years later.";
      seen.add(lower(title));
      return { title, description, startDate: parseDateInput(start), endDate: parseDateInput(end), durationMonths, active: !/^(no|n|false|0)$/i.test(r.get("active")) };
    }, async (items) => {
      const codes = old.map((c) => c.code);
      return (await prisma.course.createMany({ data: items.map((c) => { const code = nextNumericCourseCode(codes); codes.push(code); return { ...c, code }; }) })).count;
    });
  }

  if (kind === "teachers") {
    const courses = new Map((await prisma.course.findMany({ where: OPEN_COURSE, select: { id: true, title: true, teacherId: true } })).map((c) => [lower(c.title), c]));
    const known = new Map<string, Awaited<ReturnType<typeof accountByEmail>>>();
    for (const r of rows) { const e = r.get("email").toLowerCase(); if (e && !known.has(e)) known.set(e, await accountByEmail(e)); }
    const seen = new Set<string>(), given = new Set<string>();
    return sort(rows, (r) => {
      const name = r.get("name"), email = r.get("email").toLowerCase(), password = r.get("password"), phone = r.get("phone"), cnic = r.get("cnic");
      if (name.length < 2 || name.length > 80) return "Write the name.";
      if (!EMAIL_RE.test(email) || email.length > 254) return `${name}: write a correct email.`;
      const has = known.get(email);
      if (has?.role === "TEACHER") return ALREADY;
      if (has) return `${email} already has a login. Use another email.`;
      if (seen.has(email)) return `${email} is two times in the file.`;
      if (password.length < 6 || password.length > 72) return `${name}: the password needs 6 letters or more.`;
      if (phone && !normalizePhone(phone)) return `${name}: the phone number needs 11 digits.`;
      if (cnic && !normalizeCnic(cnic)) return `${name}: the CNIC needs 13 digits.`;
      const ids: string[] = [];
      for (const t of r.get("courses").split(/[;|]/).map((x) => x.trim()).filter(Boolean)) {
        const c = courses.get(lower(t));
        if (!c) return `${name}: there is no course "${t}".`;
        if (c.teacherId || given.has(c.id)) return `${name}: the course ${c.title} already has a teacher.`;
        ids.push(c.id);
      }
      ids.forEach((id) => given.add(id));
      seen.add(email);
      return { name, email, password, phone: phone ? normalizePhone(phone) : null, cnic: cnic ? normalizeCnic(cnic) : null, ids };
    }, async (items) => {
      let n = 0;
      for (const t of items) {
        await prisma.user.create({ data: { name: t.name, email: t.email, password: await bcrypt.hash(t.password, 10), role: "TEACHER", phone: t.phone, teacher: { create: { cnic: t.cnic, courses: { connect: t.ids.map((id) => ({ id })) } } } } });
        n++;
      }
      return n;
    });
  }

  if (kind === "challans") {
    const find = await studentFinder();
    const old = new Set((await prisma.challan.findMany({ select: { studentId: true, title: true } })).map((c) => `${c.studentId}|${lower(c.title)}`));
    return sort(rows, (r) => {
      const roll = r.get("roll"), s = find(roll);
      if (!roll) return "Write the roll number.";
      if (!s) return `No student has the roll number ${roll}.`;
      // Our own export has the month at the end of the fee: "Monthly fee - December 2026"
      const own = /^(.*?)\s+[-–]\s+([A-Za-z]+ \d{4})$/.exec(r.get("title"));
      const when = readMonthYear(r.get("month") || own?.[2] || "");
      if (!when) return `${roll}: write the fee month, like December 2026.`;
      const label = ((own && readMonthYear(own[2]) ? own[1] : r.get("title")) || "Fee").slice(0, 200);
      const amount = readMoney(r.get("amount")), paid = readMoney(r.get("paid")), due = date(r.get("due"));
      if (!amount) return `${roll}: write the amount as a number.`;
      if (!due) return `${roll}: check the due date.`;
      if (paid === null) return `${roll}: write the paid amount as a number.`;
      // A fee paid late can be higher, because of the late fee.
      if (paid > amount * 2) return `${roll}: more is paid than the fee. Please check.`;
      const paidOn = r.get("paidDate") ? date(r.get("paidDate")) : null;
      if (paid > 0 && !paidOn) return `${roll}: write the day it was paid.`;
      if (paidOn && parseDateInput(paidOn) > todayStart()) return `${roll}: the paid date is in the future.`;
      if (paid < amount && s.exitReason) return `${roll}: this student has left, so only paid fees can be added.`;
      const title = `${label} - ${monthName(when.month - 1)} ${when.year}`, key = `${s.id}|${lower(title)}`;
      if (old.has(key)) return ALREADY;
      old.add(key);
      return {
        studentId: s.id, title, feeMonth: when.month, feeYear: when.year, amount, items: [{ label, amount }], lateFee: paid > amount ? paid - amount : 0, paidAmount: paid, dueDate: parseDateInput(due),
        status: paid >= amount ? ("PAID" as const) : paid > 0 ? ("PARTIAL" as const) : ("UNPAID" as const), paidDate: paid > 0 && paidOn ? parseDateInput(paidOn) : null, paymentMethod: paid > 0 ? method(r.get("method")) ?? "Cash" : null, notes: r.get("notes").slice(0, 500) || null,
      };
    }, async (items) => {
      // Their own numbers, so they never take one of the numbers for new challans.
      const last = await prisma.challan.findFirst({ where: { challanNo: { startsWith: "IM-" } }, orderBy: { challanNo: "desc" }, select: { challanNo: true } });
      const from = last ? Number(last.challanNo.slice(3)) + 1 : 1;
      return (await prisma.challan.createMany({ data: items.map((c, i) => ({ ...c, challanNo: `IM-${String(from + i).padStart(6, "0")}` })) })).count;
    });
  }

  if (kind === "expenses") {
    const old = new Set((await prisma.expense.findMany({ select: { date: true, title: true, amount: true } })).map((e) => `${day(e.date)}|${lower(e.title)}|${e.amount}`));
    return sort(rows, (r) => {
      const title = r.get("title").slice(0, 120), on = date(r.get("date")), amount = readMoney(r.get("amount"));
      if (/^total$/i.test(title) && !r.get("date")) return SKIP; // the last line of our own export
      if (!title) return "Write what the money was for.";
      if (!on) return `${title}: check the date.`;
      if (!amount) return `${title}: write the amount as a number.`;
      const category = EXPENSE_CATEGORIES.find((c) => lower(c) === lower(r.get("category")));
      if (!category) return `${title}: the category must be one of ${EXPENSE_CATEGORIES.join(", ")}.`;
      if (old.has(`${day(parseDateInput(on))}|${lower(title)}|${amount}`)) return ALREADY;
      return { title, category, amount, date: parseDateInput(on), paymentMethod: method(r.get("method")), notes: r.get("notes").slice(0, 500) || null };
    }, async (items) => (await prisma.expense.createMany({ data: items })).count);
  }

  if (kind === "attendance") {
    const find = await studentFinder();
    const days = [...new Set(rows.map((r) => date(r.get("date"))).filter((d): d is string => Boolean(d)))];
    const old = new Set((await prisma.attendance.findMany({ where: { date: { in: days.map(parseDateInput) } }, select: { studentId: true, date: true } })).map((a) => `${a.studentId}|${a.date.getTime()}`));
    const seen = new Set<string>();
    return sort(rows, (r) => {
      const roll = r.get("roll"), s = find(roll), on = date(r.get("date")), mark = lower(r.get("status"));
      if (!mark || mark === "not marked" || mark === "-") return SKIP;
      if (!roll) return "Write the roll number.";
      if (!s) return `No student has the roll number ${roll}.`;
      if (!on) return `${roll}: check the date.`;
      const d = parseDateInput(on);
      if (d > todayStart()) return `${roll}: ${day(d)} is in the future.`;
      const status = /^(p|present|1)$/.test(mark) ? ("PRESENT" as const) : /^(a|absent|0)$/.test(mark) ? ("ABSENT" as const) : null;
      if (!status) return `${roll}: write Present or Absent.`;
      if (s.exitReason) return `${roll}: this student has left.`;
      const key = `${s.id}|${d.getTime()}`;
      if (old.has(key)) return ALREADY;
      if (seen.has(key)) return `${roll}: ${day(d)} is two times in the file.`;
      seen.add(key);
      return { studentId: s.id, date: d, status, markedById: extra.userId };
    }, async (items) => (await prisma.attendance.createMany({ data: items })).count);
  }

  if (kind === "admissions") {
    const courses = new Map((await prisma.course.findMany({ where: OPEN_COURSE, select: { id: true, title: true } })).map((c) => [lower(c.title), c.id]));
    const old = new Set((await prisma.enquiry.findMany({ select: { name: true, phone: true } })).map((e) => `${lower(e.name)}|${normalizePhone(e.phone ?? "") ?? ""}`));
    return sort(rows, (r) => {
      const name = r.get("name").slice(0, 120), phone = normalizePhone(r.get("phone")), email = r.get("email"), course = r.get("course"), got = r.get("received");
      if (name.length < 2) return "Write the name.";
      if (!phone) return `${name}: the phone number needs 11 digits.`;
      if (email && !EMAIL_RE.test(email)) return `${name}: check the email.`;
      if (course && !courses.has(lower(course))) return `${name}: there is no course "${course}".`;
      const on = got ? date(got) : null;
      if (got && (!on || parseDateInput(on) > todayStart())) return `${name}: check the day it was received.`;
      const status = (["NEW", "CONTACTED", "ADMITTED", "CLOSED"] as const).find((x) => x === (r.get("status").toUpperCase() || "NEW"));
      if (!status) return `${name}: the status must be New, Contacted, Admitted or Closed.`;
      const key = `${lower(name)}|${phone}`;
      if (old.has(key)) return ALREADY;
      old.add(key);
      return { name, phone, email: email || null, courseId: course ? courses.get(lower(course))! : null, message: r.get("message").slice(0, 3000) || null, status, ...(on ? { createdAt: parseDateInput(on) } : {}) };
    }, async (items) => (await prisma.enquiry.createMany({ data: items })).count);
  }

  if (kind === "employees") {
    const old = new Set((await prisma.staff.findMany({ select: { name: true, phone: true } })).map((s) => `${lower(s.name)}|${s.phone ?? ""}`));
    return sort(rows, (r) => {
      const name = r.get("name").slice(0, 80), phone = r.get("phone"), got = r.get("joined"), joined = got ? date(got) : null, fixed = readMoney(r.get("fixed")), profit = readMoney(r.get("profit"));
      if (name.length < 2) return "Write the name.";
      if (phone && !normalizePhone(phone)) return `${name}: the phone number needs 11 digits.`;
      if (got && !joined) return `${name}: check the joining date.`;
      if (fixed === null) return `${name}: write the salary as a number.`;
      if (profit === null || profit > 100) return `${name}: the profit share is between 0 and 100.`;
      const key = `${lower(name)}|${phone ? normalizePhone(phone) : ""}`;
      if (old.has(key)) return ALREADY;
      old.add(key);
      return { name, job: r.get("job").slice(0, 60), phone: phone ? normalizePhone(phone) : null, joiningDate: joined ? parseDateInput(joined) : null, payFixed: fixed || null, payProfit: profit || null };
    }, async (items) => (await prisma.staff.createMany({ data: items })).count);
  }

  // marks
  const paper = await prisma.assessment.findUnique({ where: { id: extra.id }, select: { id: true, courseId: true, totalMarks: true } });
  if (!paper) return { error: "This assessment was not found." };
  const find = await studentFinder({ courseId: paper.courseId });
  const old = new Set((await prisma.assessmentMark.findMany({ where: { assessmentId: paper.id }, select: { studentId: true } })).map((m) => m.studentId));
  const seen = new Set<string>();
  return sort(rows, (r) => {
    const roll = r.get("roll"), s = find(roll), raw = r.get("marks"), word = headKey(r.get("status"));
    const status = word === "absent" || word === "a" ? ("ABSENT" as const) : word === "notsubmitted" ? ("NOT_SUBMITTED" as const) : ("MARKED" as const);
    if (status === "MARKED" && raw === "") return SKIP;
    if (!s) return roll ? `No student of this course has the roll number ${roll}.` : "Write the roll number.";
    // Only students on this user's marks sheet: the batch's, and for a teacher their own.
    if (extra.sheet && !extra.sheet.has(s.id)) return `${roll} is not on your marks sheet for this assessment.`;
    if (old.has(s.id)) return ALREADY;
    if (seen.has(s.id)) return `${roll} is two times in the file.`;
    const marks = status === "MARKED" ? readMoney(raw) : null;
    if (status === "MARKED" && (marks === null || marks > paper.totalMarks)) return `${roll}: the marks are between 0 and ${paper.totalMarks}.`;
    seen.add(s.id);
    return { assessmentId: paper.id, studentId: s.id, status, marks, remarks: r.get("remarks").slice(0, 300) || null };
  }, async (items) => (await prisma.assessmentMark.createMany({ data: items })).count);
}

const AREA: Record<ImportKind, Area> = { courses: "courses", teachers: "teachers", challans: "fees", expenses: "expenses", attendance: "attendance", admissions: "students", marks: "tests", employees: "salaries" };

async function run(kindText: string, text: string, fileName: string, id: string, save: boolean): Promise<ImportResult> {
  const kind = String(kindText);
  const user = isImportKind(kind) ? await sessionFor(IMPORT_AREA[kind]) : null;
  if (!user || !isImportKind(kind) || !(user.role === "ADMIN" || (user.role === "TEACHER" && kind === "marks"))) redirect("/login");
  let sheet: Set<string> | undefined;
  if (kind === "marks") {
    const paper = await prisma.assessment.findUnique({ where: { id: String(id) }, select: { courseId: true, batchId: true, marks: { select: { studentId: true } } } });
    const acc = await assessmentAccess(user);
    if (!paper || !acc || !opensAssessment(acc, paper)) return { error: "This assessment was not found." };
    sheet = new Set((await prisma.student.findMany({ where: await sheetWhere(acc, paper, paper.marks.map((m) => m.studentId)), select: { id: true } })).map((s) => s.id));
  }
  if (typeof text !== "string" || text.length > 2_000_000) return { error: "This file is too big. Please use smaller parts." };

  const { columns, most, many } = IMPORTS[kind];
  const lines = readCsv(text);
  const names = columns.map((c) => new Set([headKey(c.name), headKey(c.key), ...(c.also ?? [])]));
  // Some files have a few lines about the list before the row with the column names.
  const top = lines.findIndex((l, n) => n < 20 && columns.every((c, i) => !c.need || l.some((v) => names[i].has(headKey(v)))));
  if (top === -1) return { error: `The first row must have these column names: ${columns.filter((c) => c.need).map((c) => c.name).join(", ")}. Please use the template.` };
  const head = lines[top].map(headKey);
  const at = Object.fromEntries(columns.map((c, i) => [c.key, head.findIndex((h) => names[i].has(h))]));
  const rows: Row[] = lines.map((cells, n) => ({ line: n + 1, cells })).slice(top + 1)
    .filter(({ cells }) => cells.some(Boolean) && !columns.every((c) => at[c.key] === -1 || (cells[at[c.key]] ?? "") === c.example))
    .map(({ line, cells }) => ({ line, get: (key: string) => (at[key] === -1 ? "" : (cells[at[key]] ?? "")) }));
  if (!rows.length) return { error: `There are no ${many} in this file yet.` };
  if (rows.length > most) return { error: `This file has ${rows.length} rows. Please import at most ${most} at a time.` };

  const dateKeys = columns.filter((c) => /date/i.test(c.name) || c.key === "received").map((c) => c.key);
  const written = rows.flatMap((r) => dateKeys.map((k) => r.get(k))).filter(Boolean);
  const order = dateOrder(written);
  if (order === "mixed") return { error: "Some dates have the day first and some the month first. Please write all dates like 05 Dec 2026." };
  const slash = written.find((v) => /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(v)), means = slash && readDate(slash, order);

  const p = await plan(kind, rows, (s) => readDate(s, order), { id: kind === "marks" ? String(id) : "", userId: user.id });
  if ("error" in p) return p;
  const result: ImportResult = { ready: p.ready, already: p.already, problems: p.problems.slice(0, 100), dates: means ? `${slash} is read as ${day(parseDateInput(means))}.` : undefined };
  if (!save) return result;
  const saved = await recorded(() => ({ area: AREA[kind], action: `Imported ${p.ready} ${p.ready === 1 ? IMPORTS[kind].one : many} from a file`, subject: String(fileName).slice(0, 120) || "CSV file" }), new FormData(), p.save);
  revalidatePath("/", "layout");
  return { ...result, saved };
}

/** First with save = false: nothing is changed, the page shows what would happen. Then with save = true. Old records are never changed. */
export async function importFile(kind: string, text: string, fileName: string, id: string, save: boolean): Promise<ImportResult> {
  return guard(() => run(kind, text, fileName, id, save === true));
}
