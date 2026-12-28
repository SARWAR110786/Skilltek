import { AREAS as STAFF_AREAS } from "@/lib/staff-areas";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate } from "@/lib/utils";
import { payableAmount } from "@/lib/challan";

export const AREAS = {
  fees: "Fees",
  expenses: "Expenses",
  salaries: "Salaries",
  letters: "Employee letters",
  cards: "Cards and certificates",
  staff: "Staff logins",
  students: "Students",
  teachers: "Teachers",
  courses: "Courses",
  attendance: "Attendance",
  tests: "Tests and marks",
  notices: "Notices",
  website: "Website",
  settings: "Settings",
} as const;
export type Area = keyof typeof AREAS;

type Entry = { area: Area; action: string; subject: string; detail?: string | null; removed?: boolean; amount?: number | null };
type Describe = (form: FormData) => Promise<Entry | null> | Entry | null;

/** A redirect to "?error=" or to the login page means that nothing was saved. */
function saved(error: unknown): boolean {
  const digest = String((error as { digest?: unknown })?.digest ?? "");
  return digest.startsWith("NEXT_REDIRECT") && !/[?&](error|problem)=|;\/login/.test(digest);
}

/**
 * Runs an action exactly as it is and, when it has worked, writes one line about it.
 * The record can never stop the action: if it cannot be read or written, the action goes on without it.
 */
export async function recorded<T>(describe: Describe, form: FormData, run: () => Promise<T>): Promise<T> {
  let who: Awaited<ReturnType<typeof getSession>> = null;
  let entry: Entry | null = null;
  try {
    who = await getSession();
    // Read before the action: afterwards a deleted item has no name any more.
    if (who) entry = await describe(form);
  } catch (e) {
    console.error("[activity] not described:", e);
  }
  const write = async () => {
    if (!who || !entry) return;
    try {
      await prisma.activityLog.create({
        data: { userId: who.id, userName: who.name, userRole: who.role, area: entry.area, action: entry.action, subject: entry.subject.slice(0, 300), detail: entry.detail?.slice(0, 500) || null, removed: entry.removed ?? false, amount: entry.amount ?? null },
      });
    } catch (e) {
      console.error("[activity] not written:", e);
    }
  };
  try {
    const result = await run();
    if (!(result && typeof result === "object" && "error" in result && result.error)) await write();
    return result;
  } catch (e) {
    if (saved(e)) await write();
    throw e;
  }
}

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const person = { select: { admissionNo: true, user: { select: { name: true } } } } as const;
const label = (s: { admissionNo: string; user: { name: string } }) => `${s.user.name} (${s.admissionNo})`;

// ---------------------------------------------------------------- fees and expenses
export const challanIssued: Describe = async (f) => {
  const ids = [...new Set([...f.getAll("studentIds"), ...f.getAll("studentId")].map((v) => String(v).trim()).filter(Boolean))];
  if (!ids.length) return null;
  const people = await prisma.student.findMany({ where: { id: { in: ids } }, ...person });
  const each = f.getAll("feeAmount").reduce<number>((n, v) => n + (Number(v) || 0), 0);
  const names = people.slice(0, 5).map(label).join(", ");
  return { area: "fees", action: people.length === 1 ? "Issued a challan" : `Issued ${people.length} challans`, subject: people.length > 5 ? `${names} and ${people.length - 5} more` : names, detail: `${formatCurrency(each)} each, fee month ${text(f, "feeMonth")}/${text(f, "feeYear")}`, amount: each * people.length };
};
const challan = (id: string) => prisma.challan.findUnique({ where: { id }, include: { student: person } });
export const challanPaid: Describe = async (f) => {
  const c = await challan(text(f, "id"));
  if (!c || c.status === "PAID") return null;
  return { area: "fees", action: "Marked as paid", subject: `${c.challanNo}, ${label(c.student)}`, detail: c.title, amount: payableAmount(c) };
};
export const challanChanged: Describe = async (f) => {
  const c = await challan(text(f, "id"));
  return c && { area: "fees", action: "Changed a challan", subject: `${c.challanNo}, ${label(c.student)}`, detail: `Before: ${c.title}, ${formatCurrency(c.amount)}${c.lateFee ? ` + ${formatCurrency(c.lateFee)} late fee` : ""}, due ${formatDate(c.dueDate)}`, amount: c.amount };
};
export const expenseChanged: Describe = (f) => ({ area: "expenses", action: "Changed an expense", subject: text(f, "title"), detail: `${text(f, "category")}, ${text(f, "date")}`, amount: Number(f.get("amount")) || null });
export const challanDeleted: Describe = async (f) => {
  const c = await challan(text(f, "id"));
  return c && { area: "fees", action: "Deleted a challan", subject: `${c.challanNo}, ${label(c.student)}`, detail: `${c.title}. It was ${c.status === "PAID" ? `paid, ${formatCurrency(c.paidAmount)}` : "not paid"}.`, amount: c.amount, removed: true };
};
export const expenseAdded: Describe = (f) => ({ area: "expenses", action: "Added an expense", subject: text(f, "title"), detail: `${text(f, "category")}, ${text(f, "date")}`, amount: Number(f.get("amount")) || null });
export const expenseDeleted: Describe = async (f) => {
  const e = await prisma.expense.findUnique({ where: { id: text(f, "id") } });
  return e && { area: "expenses", action: "Deleted an expense", subject: e.title, detail: `${e.category}, ${formatDate(e.date)}`, amount: e.amount, removed: true };
};

// ---------------------------------------------------------------- people and courses
export const studentAdded: Describe = (f) => ({ area: "students", action: "Added a student", subject: text(f, "name"), detail: text(f, "email") });
export const studentsImported: Describe = (f) => ({ area: "students", action: "Imported students from a file", subject: (f.get("file") as File | null)?.name || "CSV file" });
const student = async (f: FormData, action: string, removed = false): Promise<Entry | null> => {
  const s = await prisma.student.findUnique({ where: { id: text(f, "id") }, ...person });
  if (!s) return null;
  const now = text(f, "name");
  return { area: "students", action, subject: label(s), detail: [now && now !== s.user.name ? `New name: ${now}` : "", !removed && text(f, "password") ? "The password was changed" : ""].filter(Boolean).join(". "), removed };
};
export const studentChanged: Describe = (f) => student(f, "Changed a student");
export const studentDeleted: Describe = (f) => student(f, "Deleted a student", true);
export const teacherAdded: Describe = (f) => ({ area: "teachers", action: "Added a teacher", subject: text(f, "name"), detail: text(f, "email") });
const teacher = async (f: FormData, action: string, removed = false): Promise<Entry | null> => {
  const t = await prisma.teacher.findUnique({ where: { id: text(f, "id") }, select: { user: { select: { name: true, email: true } } } });
  return t && { area: "teachers", action, subject: t.user.name, detail: !removed && text(f, "password") ? "The password was changed" : t.user.email, removed };
};
export const teacherChanged: Describe = (f) => teacher(f, "Changed a teacher");
export const teacherDeleted: Describe = (f) => teacher(f, "Deleted a teacher", true);
export const courseAdded: Describe = (f) => ({ area: "courses", action: "Added a course", subject: text(f, "title") });
const course = async (f: FormData, action: string, removed = false): Promise<Entry | null> => {
  const c = await prisma.course.findUnique({ where: { id: text(f, "id") }, select: { title: true } });
  return c && { area: "courses", action, subject: c.title, removed };
};
export const courseChanged: Describe = (f) => course(f, "Changed a course");
export const courseDeleted: Describe = (f) => course(f, "Deleted a course", true);

// ---------------------------------------------------------------- website, notices, settings
export const noticeAdded: Describe = (f) => ({ area: "notices", action: "Published a notice", subject: text(f, "title") });
export const noticeDeleted: Describe = async (f) => {
  const n = await prisma.notice.findUnique({ where: { id: text(f, "id") }, select: { title: true } });
  return n && { area: "notices", action: "Deleted a notice", subject: n.title, removed: true };
};
export const storyAdded: Describe = (f) => ({ area: "website", action: "Added a student story", subject: text(f, "name") });
const story = async (f: FormData, action: string, removed = false): Promise<Entry | null> => {
  const t = await prisma.testimonial.findUnique({ where: { id: text(f, "id") }, select: { name: true } });
  return t && { area: "website", action, subject: t.name, removed };
};
export const storyShown: Describe = (f) => story(f, f.get("published") === "1" ? "Put a story on the website" : "Hid a story from the website");
export const storyDeleted: Describe = (f) => story(f, "Deleted a student story", true);
export const enquiryChanged: Describe = async (f) => {
  const e = await prisma.enquiry.findUnique({ where: { id: text(f, "id") }, select: { name: true } });
  return e && { area: "students", action: "Changed an admission form", subject: e.name, detail: `New status: ${text(f, "status").toLowerCase()}` };
};
export const enquiryDeleted: Describe = async (f) => {
  const e = await prisma.enquiry.findUnique({ where: { id: text(f, "id") }, select: { name: true, phone: true } });
  return e && { area: "students", action: "Deleted an admission form", subject: e.name, detail: e.phone, removed: true };
};
const top = (action: string): Describe => async (f) => {
  const id = text(f, "course");
  const c = id ? await prisma.course.findUnique({ where: { id }, select: { title: true } }) : null;
  return { area: "website", action, subject: c?.title ?? "Every course", detail: `${text(f, "month")}/${text(f, "year")}` };
};
export const topPublished = top("Published the top students");
export const topRemoved = top("Removed the top students from the website");
export const settingsChanged: Describe = () => ({ area: "settings", action: "Changed the settings", subject: "Institute profile and bank details" });
export const passwordChanged: Describe = () => ({ area: "settings", action: "Changed the admin password", subject: "Own account" });

// ---------------------------------------------------------------- salaries
const monthOf = (y: number | string, m: number | string) => `${m}/${y}`;
export const staffChanged: Describe = async (f) => {
  const old = text(f, "id") ? await prisma.staff.findUnique({ where: { id: text(f, "id") } }) : null;
  const teacher = text(f, "teacherId") ? await prisma.teacher.findUnique({ where: { id: text(f, "teacherId") }, select: { user: { select: { name: true } } } }) : null;
  const pay = (p: [string, unknown, string][]) => p.filter(([, v]) => Number(v)).map(([k, v, u]) => `${k} ${v}${u}`).join(", ") || "no pay";
  const now = pay([["full", text(f, "payFixed"), ""], ["percentage", text(f, "payPercent"), "%"], ["per student", text(f, "payPerStudent"), ""], ["profit share", text(f, "payProfit"), "%"]]);
  const was = old && pay([["full", old.payFixed, ""], ["percentage", old.payPercent, "%"], ["per student", old.payPerStudent, ""], ["profit share", old.payProfit, "%"]]);
  return { area: "salaries", action: old ? "Changed how a person is paid" : "Set how a person is paid", subject: teacher?.user.name || old?.name || text(f, "name"), detail: was && was !== now ? `${was} → ${now}` : now };
};
export const salaryChanged: Describe = async (f) => {
  const s = await prisma.staff.findUnique({ where: { id: text(f, "staffId") }, select: { name: true } });
  return s && { area: "salaries", action: "Changed a salary by hand", subject: `${s.name}, ${monthOf(text(f, "year"), text(f, "month"))}`, detail: `Bonus ${text(f, "bonus") || 0}, advance ${text(f, "advance") || 0}, deduction ${text(f, "deduction") || 0}${text(f, "note") ? `. ${text(f, "note")}` : ""}` };
};
export const salaryApproved: Describe = (f) => ({ area: "salaries", action: "Approved the salaries", subject: monthOf(text(f, "year"), text(f, "month")), amount: Number(f.get("seen")) || null });
export const salaryPaid: Describe = async (f) => {
  const s = await prisma.salary.findUnique({ where: { id: text(f, "id") } });
  return s && { area: "salaries", action: "Paid a salary", subject: `${s.name}, ${monthOf(s.year, s.month)}`, detail: text(f, "method") || null, amount: Number(f.get("amount")) || null };
};

// ---------------------------------------------------------------- employee letters
export const letterSaved: Describe = (f) => ({ area: "letters", action: text(f, "id") ? "Changed a letter" : "Wrote a letter", subject: `${text(f, "toName")}, ${text(f, "subject")}` });
export const letterDeleted: Describe = async (f) => {
  const l = await prisma.letter.findUnique({ where: { id: text(f, "id") }, select: { toName: true, subject: true, refNo: true } });
  return l && { area: "letters", action: "Deleted a letter", subject: `${l.toName}, ${l.subject}`, detail: l.refNo, removed: true };
};
export const letterheadSaved: Describe = (f) => ({ area: "letters", action: "Changed the letterhead", subject: (f.get("file") as File | null)?.size ? "New file" : "Settings" });
export const staffLoginSaved: Describe = (f) => ({ area: "staff", action: text(f, "id") ? "Changed a staff login" : "Added a staff login", subject: text(f, "name"), detail: [f.getAll("area").map((k) => STAFF_AREAS.find((a) => a.key === k)?.name).filter(Boolean).join(", "), f.get("mayDelete") ? "may delete" : "", text(f, "id") && text(f, "password") ? "The password was changed" : ""].filter(Boolean).join("; ") });
export const staffLoginDeleted: Describe = async (f) => { const u = await prisma.user.findFirst({ where: { id: text(f, "id"), staffLogin: { isNot: null } }, select: { name: true, email: true } }); return u && { area: "staff", action: "Deleted a staff login", subject: `${u.name} (${u.email})`, removed: true }; };

export const cardsIssued: Describe = (f) => { const n = f.getAll("student").length; return { area: "cards", action: "Issued", subject: `${text(f, "title")}, ${n} ${n === 1 ? "student" : "students"}` }; };
export const cardDeleted: Describe = async (f) => {
  const list = await prisma.issuedCard.findMany({ where: text(f, "batch") ? { batch: text(f, "batch") } : { id: text(f, "id") }, select: { title: true, student: { select: { admissionNo: true, user: { select: { name: true } } } } } });
  return list.length ? { area: "cards", action: "Deleted", subject: `${list[0].title}, ${list.length === 1 ? `${list[0].student.user.name} (${list[0].student.admissionNo})` : `${list.length} students`}`, removed: true } : null;
};
export const signSaved: Describe = (f) => ({ area: "cards", action: "Changed the signature", subject: text(f, "name") || "Signature" });
export const photosSaved: Describe = (f) => { const n = f.getAll("student").length; return { area: "cards", action: "Added photos", subject: `${n} ${n === 1 ? "student" : "students"}` }; };
export const photoDeleted: Describe = async (f) => { const s = await prisma.student.findUnique({ where: { id: text(f, "id") }, select: { admissionNo: true, user: { select: { name: true } } } }); return s && { area: "cards", action: "Deleted a photo", subject: `${s.user.name} (${s.admissionNo})`, removed: true }; };


// ---------------------------------------------------------------- teaching
export const attendanceSaved: Describe = async (f) => {
  const c = await prisma.course.findUnique({ where: { id: text(f, "courseId") }, select: { title: true } });
  return c && { area: "attendance", action: "Saved attendance", subject: c.title, detail: text(f, "date").split("-").reverse().join("/") };
};
const quiz = async (f: FormData, action: (assigned: boolean) => string, removed = false): Promise<Entry | null> => {
  const q = await prisma.quiz.findUnique({ where: { id: text(f, "id") }, select: { title: true, status: true, course: { select: { title: true } } } });
  return q && { area: "tests", action: action(q.status === "ASSIGNED"), subject: q.title, detail: q.course.title, removed };
};
export const quizAdded: Describe = (f) => ({ area: "tests", action: "Created a quiz", subject: text(f, "title") });
export const quizChanged: Describe = (f) => quiz(f, () => "Changed a quiz");
export const quizToggled: Describe = (f) => quiz(f, (on) => (on ? "Took a quiz back from students" : "Gave a quiz to students"));
export const quizDeleted: Describe = (f) => quiz(f, () => "Deleted a quiz", true);
export const questionDeleted: Describe = async (f) => {
  const q = await prisma.quizBankQuestion.findUnique({ where: { id: text(f, "id") }, select: { text: true } });
  return q && { area: "tests", action: "Deleted a quiz bank question", subject: q.text, removed: true };
};
const work = async (f: FormData, action: (assigned: boolean) => string, removed = false): Promise<Entry | null> => {
  const a = await prisma.assignment.findUnique({ where: { id: text(f, "id") }, select: { title: true, status: true, course: { select: { title: true } } } });
  return a && { area: "tests", action: action(a.status === "ASSIGNED"), subject: a.title, detail: a.course.title, removed };
};
export const workAdded: Describe = (f) => ({ area: "tests", action: "Created an assignment", subject: text(f, "title") });
export const workChanged: Describe = (f) => work(f, () => "Changed an assignment");
export const workToggled: Describe = (f) => work(f, (on) => (on ? "Took an assignment back from students" : "Gave an assignment to students"));
export const workDeleted: Describe = (f) => work(f, () => "Deleted an assignment", true);
export const fileDeleted: Describe = async (f) => {
  const a = await prisma.assignmentAttachment.findUnique({ where: { id: text(f, "id") }, select: { fileName: true } });
  return a && { area: "tests", action: "Deleted an assignment file", subject: a.fileName, removed: true };
};
export const workGraded: Describe = async (f) => {
  const s = await prisma.assignmentSubmission.findUnique({ where: { id: text(f, "id") }, select: { assignment: { select: { title: true } }, student: person } });
  return s && { area: "tests", action: "Marked an assignment", subject: `${s.assignment.title}, ${label(s.student)}` };
};
export const workGradedAll: Describe = () => ({ area: "tests", action: "Marked assignments", subject: "All submissions of one assignment" });
const paper = async (f: FormData, action: string, removed = false): Promise<Entry | null> => {
  const a = await prisma.assessment.findUnique({ where: { id: text(f, "id") }, select: { title: true, course: { select: { title: true } } } });
  return a && { area: "tests", action, subject: a.title, detail: a.course.title, removed };
};
export const paperAdded: Describe = (f) => ({ area: "tests", action: "Created an assessment", subject: text(f, "title") });
export const paperChanged: Describe = (f) => paper(f, "Changed an assessment");
export const paperMarked: Describe = (f) => paper(f, "Saved assessment marks");
export const paperDeleted: Describe = (f) => paper(f, "Deleted an assessment and its marks", true);

const batchName = (id: string) => prisma.batch.findUnique({ where: { id }, select: { name: true, course: { select: { title: true } } } });
export const batchChanged: Describe = async (f) => {
  const c = await prisma.course.findUnique({ where: { id: text(f, "courseId") }, select: { title: true } });
  return { area: "courses", action: text(f, "id") ? "Changed a batch" : "Added a batch", subject: `${text(f, "name")}, ${c?.title ?? ""}`, detail: [f.getAll("days").join(" "), text(f, "startTime") && `${text(f, "startTime")} to ${text(f, "endTime")}`, text(f, "seats") && `${text(f, "seats")} seats`].filter(Boolean).join(", ") };
};
export const batchStatus: Describe = async (f) => {
  const b = await batchName(text(f, "id"));
  return b && { area: "courses", action: text(f, "status") === "COMPLETED" ? "Marked a batch completed" : "Opened a batch again", subject: `${b.name}, ${b.course.title}` };
};
export const batchDeleted: Describe = async (f) => {
  const b = await batchName(text(f, "id"));
  return b && { area: "courses", action: "Deleted a batch", subject: `${b.name}, ${b.course.title}`, removed: true };
};
export const batchMove: Describe = async (f) => {
  const m = await prisma.batchStudent.findUnique({ where: { id: text(f, "memberId") }, include: { student: person, batch: { select: { name: true } } } });
  const to = await batchName(text(f, "to"));
  return m && to && { area: "courses", action: "Moved a student to another batch", subject: label(m.student), detail: `${m.batch.name} to ${to.name}, from ${text(f, "from")}` };
};
export const batchStudentAdded: Describe = async (f) => {
  const s = await prisma.student.findUnique({ where: { id: text(f, "studentId") }, ...person });
  const b = await batchName(text(f, "batchId"));
  return s && b && { area: "courses", action: "Added a student to a batch", subject: label(s), detail: `${b.name}, ${b.course.title}${f.get("extra") === "yes" ? ", extra seat" : ""}` };
};

// ---------------------------------------------------------------- joining courses
export const courseJoined: Describe = async (f) => {
  const all = await prisma.course.findMany({ where: { id: { in: [String(f.get("target") ?? ""), ...f.getAll("join").map(String)] } }, select: { id: true, title: true } });
  const into = all.find((c) => c.id === f.get("target"))?.title ?? "";
  return { area: "courses", action: "Joined courses", subject: `${all.filter((c) => c.id !== f.get("target")).map((c) => c.title).join(", ")} into ${into}`, detail: "Each old course is now a batch. Logins, roll numbers and challan numbers did not change." };
};
export const courseJoinUndone: Describe = async (f) => {
  const b = await prisma.batch.findUnique({ where: { id: String(f.get("batch") ?? "") }, select: { course: { select: { title: true } }, joinedFrom: { select: { title: true } } } });
  return b?.joinedFrom ? { area: "courses", action: "Undid a course join", subject: `${b.joinedFrom.title} out of ${b.course.title}` } : null;
};

