import { Prisma } from "@/generated/prisma/client";
import { OPEN_COURSE } from "@/lib/batches";
import { lockedTransaction, prisma } from "@/lib/prisma";

/**
 * "Join courses": old courses made for one time slot (CIT, CIT Evening, CIT Night) become batches of one course.
 * Everything moves in one transaction and nothing is renumbered: logins, roll numbers and challan numbers stay.
 * The totals of each old course are counted before and counted again on its batch after; if one differs, nothing changes.
 */

type Tx = Prisma.TransactionClient;
export const UNDO_DAYS = 30;
const DAY = 86_400_000;

export type Totals = { students: number; attendance: number; quizzes: number; assignments: number; assessments: number; results: number; challans: number; billed: number; paid: number };
export const TOTAL_NAMES: Record<keyof Totals, string> = {
  students: "Students", attendance: "Attendance", quizzes: "Quizzes", assignments: "Assignments", assessments: "Assessments",
  results: "Results", challans: "Challans", billed: "Billed", paid: "Paid",
};

/** Everything of one course, by the rules used before batches (records with no batch go by the student's course). */
async function courseTotals(tx: Tx, courseId: string): Promise<Totals> {
  const att = { OR: [{ batchId: null, student: { courseId } }, { batch: { courseId } }] };
  const [students, attendance, quizzes, assignments, assessments, attempts, submissions, marks, money] = await Promise.all([
    tx.student.count({ where: { courseId } }),
    tx.attendance.count({ where: att }),
    tx.quiz.count({ where: { courseId } }),
    tx.assignment.count({ where: { courseId } }),
    tx.assessment.count({ where: { courseId } }),
    tx.quizAttempt.count({ where: { quiz: { courseId } } }),
    tx.assignmentSubmission.count({ where: { assignment: { courseId } } }),
    tx.assessmentMark.count({ where: { assessment: { courseId } } }),
    tx.challan.aggregate({ where: att, _count: { _all: true }, _sum: { amount: true, paidAmount: true } }),
  ]);
  return { students, attendance, quizzes, assignments, assessments, results: attempts + submissions + marks, challans: money._count._all, billed: money._sum.amount ?? 0, paid: money._sum.paidAmount ?? 0 };
}

/** Everything of one batch, by the batch on each record. */
async function batchTotals(tx: Tx, batchId: string, studentIds: string[]): Promise<Totals> {
  const [students, attendance, quizzes, assignments, assessments, attempts, submissions, marks, money] = await Promise.all([
    tx.student.count({ where: { id: { in: studentIds } } }),
    tx.attendance.count({ where: { batchId } }),
    tx.quiz.count({ where: { batchId } }),
    tx.assignment.count({ where: { batchId } }),
    tx.assessment.count({ where: { batchId } }),
    tx.quizAttempt.count({ where: { quiz: { batchId } } }),
    tx.assignmentSubmission.count({ where: { assignment: { batchId } } }),
    tx.assessmentMark.count({ where: { assessment: { batchId } } }),
    tx.challan.aggregate({ where: { batchId }, _count: { _all: true }, _sum: { amount: true, paidAmount: true } }),
  ]);
  return { students, attendance, quizzes, assignments, assessments, results: attempts + submissions + marks, challans: money._count._all, billed: money._sum.amount ?? 0, paid: money._sum.paidAmount ?? 0 };
}

const sameTotals = (a: Totals, b: Totals) => (Object.keys(a) as (keyof Totals)[]).filter((k) => Math.abs(a[k] - b[k]) > 0.001);

/** Courses that can be joined into another: running, not joined, with exactly one batch. */
export async function joinableCourses() {
  const all = await prisma.course.findMany({
    where: { ...OPEN_COURSE, active: true },
    orderBy: { title: "asc" },
    select: { id: true, title: true, _count: { select: { students: true } }, batches: { select: { id: true, name: true }, orderBy: { createdAt: "asc" } } },
  });
  return all.map((c) => ({ id: c.id, title: c.title, students: c._count.students, batches: c.batches, joinable: c.batches.length === 1 }));
}

export type Repeat = { a: string; b: string; why: string };

/** Students of the chosen courses who may be the same person: same phone, or same name and guardian. The office decides. */
async function repeats(courseIds: string[]): Promise<Repeat[]> {
  const people = await prisma.student.findMany({
    where: { courseId: { in: courseIds } },
    select: { id: true, admissionNo: true, guardianName: true, guardianPhone: true, courseId: true, user: { select: { name: true, phone: true } }, course: { select: { title: true } } },
  });
  const digits = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "").slice(-10);
  const key = (v: string | null | undefined) => (v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const out: Repeat[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const a = people[i], b = people[j];
      if (a.courseId === b.courseId) continue;
      const phonesA = [digits(a.user.phone), digits(a.guardianPhone)].filter((p) => p.length >= 7);
      const samePhone = [digits(b.user.phone), digits(b.guardianPhone)].some((p) => p.length >= 7 && phonesA.includes(p));
      const sameName = key(a.user.name) === key(b.user.name) && key(a.guardianName) !== "" && key(a.guardianName) === key(b.guardianName);
      if (samePhone || sameName) {
        const who = (s: typeof a) => `${s.user.name} (${s.admissionNo}, ${s.course?.title ?? ""})`;
        out.push({ a: who(a), b: who(b), why: samePhone && sameName ? "Same name, guardian and phone" : samePhone ? "Same phone" : "Same name and guardian" });
      }
    }
  }
  return out;
}

export type Preview = {
  target: { id: string; title: string; batches: number; openWork: number };
  parts: { id: string; title: string; batchId: string; batchName: string; totals: Totals }[];
  repeats: Repeat[];
  problem: string | null;
};

/** What a join would do, without changing anything. */
export async function joinPreview(targetId: string, joinIds: string[]): Promise<Preview | null> {
  const ids = [...new Set(joinIds.filter((id) => id && id !== targetId))].slice(0, 6);
  const all = await joinableCourses(), target = all.find((c) => c.id === targetId);
  if (!target || !ids.length) return null;
  const chosen = ids.map((id) => all.find((c) => c.id === id));
  const problem = chosen.some((c) => !c)
    ? "One of the chosen courses is not running or is already joined."
    : chosen.some((c) => !c!.joinable)
      ? `${chosen.find((c) => !c!.joinable)!.title} has more than one batch. Only a course with one batch can be joined into another.`
      : null;
  const parts = await lockedTransaction(async (tx) =>
    Promise.all(
      chosen.filter((c) => c && c.joinable).map(async (c) => ({ id: c!.id, title: c!.title, batchId: c!.batches[0].id, batchName: batchNameFor(c!.batches[0].name, c!.title), totals: await courseTotals(tx, c!.id) })),
    ),
  );
  // Work "for all batches" of a course with more batches would also be for the joined ones.
  const openWork = target.batches.length > 1 ? (await Promise.all([prisma.quiz.count({ where: { courseId: target.id, batchId: null } }), prisma.assignment.count({ where: { courseId: target.id, batchId: null } }), prisma.assessment.count({ where: { courseId: target.id, batchId: null } })])).reduce((n, v) => n + v, 0) : 0;
  return { target: { id: target.id, title: target.title, batches: target.batches.length, openWork }, parts, repeats: await repeats([target.id, ...parts.map((p) => p.id)]), problem };
}

/** A joined course's batch is named after the old course, unless it already has its own name. */
const batchNameFor = (name: string, courseTitle: string) => (name === "Main batch" ? courseTitle.slice(0, 60) : name);

export class JoinError extends Error {}

/** Joins the courses into the target in one transaction. Throws JoinError with the reason; then nothing has changed. */
export async function joinCourses(targetId: string, joinIds: string[]) {
  const p = await joinPreview(targetId, joinIds);
  if (!p) throw new JoinError("Choose the main course and at least one course to join into it.");
  if (p.problem) throw new JoinError(p.problem);
  return lockedTransaction(async (tx) => {
    // Lock the batches and courses so nothing else changes them meanwhile.
    const courseIds = [targetId, ...p.parts.map((x) => x.id)];
    await tx.$queryRaw`select id from public."Batch" where "courseId" = any(${courseIds}) for update`;
    await tx.$queryRaw`select id from public."Course" where id = any(${courseIds}) for update`;
    const targetBatches = await tx.batch.findMany({ where: { courseId: targetId }, orderBy: { createdAt: "asc" }, select: { id: true } });
    if (!targetBatches.length) throw new JoinError("The main course has no batch.");
    const beforeTarget = await courseTotals(tx, targetId), expected = { ...beforeTarget };

    // The main course had one batch: its work "for all batches" was for that batch. Keep it that way.
    if (targetBatches.length === 1) {
      const only = { courseId: targetId, batchId: null }, set = { batchId: targetBatches[0].id };
      await tx.quiz.updateMany({ where: only, data: set });
      await tx.assignment.updateMany({ where: only, data: set });
      await tx.assessment.updateMany({ where: only, data: set });
    }

    for (const part of p.parts) {
      const before = await courseTotals(tx, part.id);
      for (const k of Object.keys(expected) as (keyof Totals)[]) expected[k] += before[k];
      const course = await tx.course.findUniqueOrThrow({ where: { id: part.id }, select: { title: true } });
      const batch = await tx.batch.findUniqueOrThrow({ where: { id: part.batchId }, select: { id: true, name: true, courseId: true } });
      if (batch.courseId !== part.id) throw new JoinError(`${course.title} changed while joining. Please try again.`);
      const studentIds = (await tx.student.findMany({ where: { courseId: part.id }, select: { id: true } })).map((s) => s.id);
      const bank = (await tx.quizBankQuestion.findMany({ where: { courseId: part.id }, select: { id: true } })).map((r) => r.id);
      const enquiries = (await tx.enquiry.findMany({ where: { courseId: part.id }, select: { id: true } })).map((r) => r.id);

      // Old records (no batch) of this course get its batch, so they stay with it inside the main course.
      // A day that already has a mark in this batch keeps its old mark as it is (the totals check then stops the join).
      await tx.$executeRaw`update public."Attendance" a set "batchId" = ${batch.id} from public."Student" s
        where s.id = a."studentId" and s."courseId" = ${part.id} and a."batchId" is null
          and not exists (select 1 from public."Attendance" x where x."studentId" = a."studentId" and x.date = a.date and x."batchId" = ${batch.id})`;
      const old = { courseId: part.id };
      for (const m of [tx.quiz, tx.assignment, tx.assessment] as const) {
        await (m as typeof tx.quiz).updateMany({ where: { ...old, batchId: null }, data: { batchId: batch.id } });
        await (m as typeof tx.quiz).updateMany({ where: old, data: { courseId: targetId } });
      }
      // Challans have no course of their own here: the batch on them is enough.
      await tx.challan.updateMany({ where: { batchId: null, student: { courseId: part.id } }, data: { batchId: batch.id } });
      await tx.quizBankQuestion.updateMany({ where: { id: { in: bank } }, data: { courseId: targetId } });
      await tx.enquiry.updateMany({ where: { id: { in: enquiries } }, data: { courseId: targetId } });
      // The batch first, then the students: they keep their place in the batch, which is now in the main course.
      await tx.batch.update({ where: { id: batch.id }, data: { courseId: targetId, name: batchNameFor(batch.name, course.title), joinedFromId: part.id, joinedAt: new Date(), joinUndo: { name: batch.name, bank, enquiries } } });
      await tx.student.updateMany({ where: { id: { in: studentIds } }, data: { courseId: targetId } });
      await tx.course.update({ where: { id: part.id }, data: { active: false } });

      const after = await batchTotals(tx, batch.id, studentIds);
      const moved = await tx.student.count({ where: { id: { in: studentIds }, courseId: targetId } });
      const off = sameTotals(before, after);
      if (off.length || moved !== studentIds.length) {
        throw new JoinError(`${course.title}: the totals did not match after the join (${(off.length ? off : ["students"]).map((k) => `${TOTAL_NAMES[k as keyof Totals]} ${before[k as keyof Totals]} before, ${after[k as keyof Totals]} after`).join("; ")}). Nothing was changed.`);
      }
    }
    // The main course now has its own records plus those of every joined course.
    const afterTarget = await courseTotals(tx, targetId);
    const off = sameTotals(expected, afterTarget);
    if (off.length) throw new JoinError(`The main course totals did not add up (${off.map((k) => TOTAL_NAMES[k as keyof Totals]).join(", ")}). Nothing was changed.`);
    return { target: p.target.title, joined: p.parts.map((x) => x.title) };
  });
}

/** Joins of the last 30 days that can still be undone. */
export async function recentJoins() {
  const since = new Date(Date.now() - UNDO_DAYS * DAY);
  const rows = await prisma.batch.findMany({
    where: { joinedFromId: { not: null }, joinedAt: { gte: since } },
    orderBy: { joinedAt: "desc" },
    select: { id: true, name: true, joinedAt: true, course: { select: { id: true, title: true } }, joinedFrom: { select: { id: true, title: true } } },
  });
  return rows.map((r) => ({ batchId: r.id, batch: r.name, into: r.course, from: r.joinedFrom!, at: r.joinedAt!, until: new Date(r.joinedAt!.getTime() + UNDO_DAYS * DAY) }));
}

/** Puts a joined course back as it was: its batch, students and records go back; the main course keeps the rest. */
export async function undoJoin(batchId: string) {
  return lockedTransaction(async (tx) => {
    await tx.$queryRaw`select id from public."Batch" where id = ${batchId} for update`;
    const b = await tx.batch.findUnique({ where: { id: batchId }, select: { id: true, courseId: true, name: true, joinedFromId: true, joinedAt: true, joinUndo: true } });
    if (!b?.joinedFromId || !b.joinedAt) throw new JoinError("This join was already undone.");
    if (Date.now() - b.joinedAt.getTime() > UNDO_DAYS * DAY) throw new JoinError(`A join can be undone for ${UNDO_DAYS} days only.`);
    const back = b.joinedFromId, into = b.courseId, undo = (b.joinUndo ?? {}) as { name?: string; bank?: string[]; enquiries?: string[] };
    // Students of this batch go back, unless they are now also in another batch of the main course.
    const members = await tx.batchStudent.findMany({ where: { batchId: b.id }, orderBy: { joinedAt: "desc" }, select: { studentId: true, leftAt: true } });
    const elsewhere = new Set((await tx.batchStudent.findMany({ where: { studentId: { in: members.map((m) => m.studentId) }, leftAt: null, batchId: { not: b.id }, batch: { courseId: into } }, select: { studentId: true } })).map((m) => m.studentId));
    const studentIds = (await tx.student.findMany({ where: { id: { in: [...new Set(members.map((m) => m.studentId))].filter((s) => !elsewhere.has(s)) }, courseId: into }, select: { id: true } })).map((s) => s.id);
    const before = await batchTotals(tx, b.id, studentIds);

    await tx.batch.update({ where: { id: b.id }, data: { courseId: back, name: undo.name ?? b.name, joinedFromId: null, joinedAt: null, joinUndo: Prisma.DbNull } });
    for (const m of [tx.quiz, tx.assignment, tx.assessment] as const) await (m as typeof tx.quiz).updateMany({ where: { batchId: b.id }, data: { courseId: back } });
    await tx.quizBankQuestion.updateMany({ where: { id: { in: undo.bank ?? [] }, courseId: into }, data: { courseId: back } });
    await tx.enquiry.updateMany({ where: { id: { in: undo.enquiries ?? [] }, courseId: into }, data: { courseId: back } });
    await tx.student.updateMany({ where: { id: { in: studentIds } }, data: { courseId: back } });
    await tx.course.update({ where: { id: back }, data: { active: true } });

    const after = await batchTotals(tx, b.id, studentIds);
    const moved = await tx.student.count({ where: { id: { in: studentIds }, courseId: back } });
    const off = sameTotals(before, after);
    if (off.length || moved !== studentIds.length) throw new JoinError("The totals did not match. Nothing was changed.");
    const course = await tx.course.findUniqueOrThrow({ where: { id: back }, select: { title: true } });
    return { course: course.title, students: studentIds.length };
  });
}
