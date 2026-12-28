import { MONTHS, isOverdue, monthName, payableAmount } from "@/lib/challan";
import { prisma } from "@/lib/prisma";
import { reminderText, whatsappNumber } from "@/lib/reminder";
import { dateInputValue } from "@/lib/utils";
import { feeScope } from "@/lib/batches";

export type Owing = {
  id: string; name: string; roll: string; course: string; courseId: string; active: boolean;
  guardian: string; phones: { label: string; number: string }[]; to: string | null;
  months: string[]; slips: number; owes: number; late: number; oldestDue: Date; daysLate: number;
  reminded: Date | null; remindedToday: boolean; text: string;
};

/** Everyone who still owes a fee today, the largest amount first. The amounts are worked out the same way as on Fee challans. */
export async function outstanding(course: string, batch?: string) {
  // A fee belongs to the batch on its challan; old challans to the course's first batch.
  const scope = await feeScope(course, batch);
  const [challans, setting] = await Promise.all([
    prisma.challan.findMany({
      where: { status: { not: "PAID" }, ...scope.where },
      include: { student: { include: { user: true, course: { select: { title: true } } } } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.setting.findFirst({ select: { instituteName: true } }),
  ]);
  const reminded = new Map((await prisma.feeReminder.findMany()).map((r) => [r.studentId, r.at]));
  const today = Date.now(), map = new Map<string, Owing>();
  for (const c of challans) {
    const left = payableAmount(c) - c.paidAmount;
    if (left <= 0) continue;
    const s = c.student, month = c.feeMonth ?? c.createdAt.getMonth() + 1, year = c.feeYear ?? c.createdAt.getFullYear();
    let o = map.get(s.id);
    if (!o) {
      const phones = [s.guardianPhone && { label: s.guardianName ? `Guardian, ${s.guardianName}` : "Guardian", number: s.guardianPhone }, s.user.phone && { label: "Student", number: s.user.phone }].filter(Boolean) as Owing["phones"];
      o = { id: s.id, name: s.user.name, roll: s.admissionNo, course: s.course?.title ?? "No class", courseId: s.courseId ?? "", active: s.status === "ACTIVE", guardian: s.guardianName ?? "", phones, to: whatsappNumber(s.guardianPhone, s.user.phone), months: [], slips: 0, owes: 0, late: 0, oldestDue: c.dueDate, daysLate: 0, reminded: reminded.get(s.id) ?? null, remindedToday: Boolean(reminded.get(s.id) && dateInputValue(reminded.get(s.id)!) === dateInputValue(new Date())), text: "" };
      map.set(s.id, o);
    }
    const label = `${monthName(month - 1)} ${year}`;
    if (!o.months.includes(label)) o.months.push(label);
    o.slips += 1; o.owes += left;
    if (isOverdue(c)) o.late += left;
    if (c.dueDate < o.oldestDue) o.oldestDue = c.dueDate;
  }
  const rows = [...map.values()];
  // The message lists every month the student owes, like Remind all.
  for (const o of rows) {
    const own = challans.filter((c) => c.studentId === o.id && payableAmount(c) - c.paidAmount > 0);
    o.text = reminderText(o.name, setting?.instituteName || "SkillTek", own.map((c) => ({ month: `${monthName((c.feeMonth ?? c.createdAt.getMonth() + 1) - 1)} ${c.feeYear ?? c.createdAt.getFullYear()}`, amount: payableAmount(c) - c.paidAmount, dueDate: c.dueDate })));
    o.daysLate = Math.max(0, Math.floor((today - o.oldestDue.getTime()) / 86400000));
  }
  rows.sort((a, b) => b.owes - a.owes || a.name.localeCompare(b.name));
  return { rows, total: rows.reduce((n, r) => n + r.owes, 0), late: rows.reduce((n, r) => n + r.late, 0), slips: rows.reduce((n, r) => n + r.slips, 0), MONTHS };
}
