"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recorded, salaryApproved, salaryChanged, salaryPaid, staffChanged } from "@/lib/activity";
import { PAYMENT_METHODS, monthKey, readMonth, readYear } from "@/lib/finance";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { guard } from "@/lib/safe-action";
import { salariesOf } from "@/lib/salary";
import { dateInputValue, parseDateInput } from "@/lib/utils";
import { normalizePhone } from "@/lib/validation";

const text = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);
/** Rupees or percent. Empty is nothing; a wrong number gives null. */
function amount(f: FormData, k: string, most = 100_000_000): number | null {
  const t = text(f, k, 20);
  const n = t === "" ? 0 : Number(t);
  return Number.isFinite(n) && n >= 0 && n <= most ? Math.round(n * 100) / 100 : null;
}
const page = (year: number, month: number, more = "") => `/admin/salaries?year=${year}&month=${month}${more}`;

function refresh() {
  for (const p of ["/admin/salaries", "/admin/expenses", "/admin/reports", "/admin", "/teacher/salary"]) revalidatePath(p);
}

async function saveStaff__impl(f: FormData) {
  await requireUser("ADMIN", "money");
  const id = text(f, "id"), teacherId = text(f, "teacherId") || null;
  const back = "/admin/salaries/people";
  const edit = id ? `&edit=${id}` : teacherId ? `&teacher=${teacherId}` : "";
  const teacher = teacherId ? await prisma.teacher.findUnique({ where: { id: teacherId }, select: { user: { select: { name: true } } } }) : null;
  if (teacherId && !teacher) redirect(back);
  const name = teacher?.user.name ?? text(f, "name", 80);
  const phone = text(f, "phone", 20);
  if (name.length < 2) redirect(`${back}?error=name${edit}`);
  if (phone && !normalizePhone(phone)) redirect(`${back}?error=phone${edit}`);
  const joined = text(f, "joiningDate", 10);
  if (joined && (!/^\d{4}-\d{2}-\d{2}$/.test(joined) || joined < "1950" || Number.isNaN(Date.parse(joined)))) redirect(`${back}?error=date${edit}`);
  const [payFixed, payPercent, payPerStudent, payProfit] = [amount(f, "payFixed"), amount(f, "payPercent", 100), amount(f, "payPerStudent"), amount(f, "payProfit", 100)];
  if ([payFixed, payPercent, payPerStudent, payProfit].includes(null)) redirect(`${back}?error=amount${edit}`);
  const data = {
    name, job: text(f, "job", 60), phone: phone ? normalizePhone(phone) : null, active: f.get("active") !== "no", joiningDate: joined ? parseDateInput(joined) : null,
    payFixed: payFixed || null, payPercent: payPercent || null, payPerStudent: payPerStudent || null, payProfit: payProfit || null, countAllStudents: f.get("countAllStudents") === "yes",
  };
  // Only teachers have courses of their own.
  const old = id ? await prisma.staff.findUnique({ where: { id } }) : null;
  if (!(old ? old.teacherId : teacherId)) Object.assign(data, { payPercent: null, payPerStudent: null });
  if (old) await prisma.staff.update({ where: { id }, data });
  else await prisma.staff.create({ data: { ...data, teacherId } });
  refresh();
  redirect(`${back}?saved=1`);
}

async function saveHand__impl(f: FormData) {
  await requireUser("ADMIN", "money");
  const staffId = text(f, "staffId"), year = readYear(text(f, "year")), month = readMonth(text(f, "month"));
  if (!month || !staffId) return;
  const [bonus, advance, deduction] = [amount(f, "bonus"), amount(f, "advance"), amount(f, "deduction")];
  if (bonus === null || advance === null || deduction === null) redirect(page(year, month, `&edit=${staffId}&error=amount`));
  // A month is approved for everybody together, so no new line can be added to it afterwards.
  if (await prisma.salary.count({ where: { year, month, approvedAt: { not: null } } })) redirect(page(year, month, "&error=locked"));
  const data = { bonus, advance, deduction, note: text(f, "note", 200) || null };
  await prisma.salary.upsert({ where: { staffId_year_month: { staffId, year, month } }, update: data, create: { ...data, staffId, year, month } });
  refresh();
  redirect(page(year, month, "&saved=1"));
}

async function approveMonth__impl(f: FormData) {
  const user = await requireUser("ADMIN", "money");
  const year = readYear(text(f, "year")), month = readMonth(text(f, "month"));
  if (!month) return;
  const key = monthKey(year, month), today = dateInputValue();
  if (key > today.slice(0, 7)) redirect(page(year, month, "&error=future"));
  const m = await salariesOf(year, month);
  if (m.approvedAt || !m.rows.length) redirect(page(year, month));
  if (m.rows.some((r) => r.net < 0)) redirect(page(year, month, "&error=minus"));
  // What the admin saw must be what is approved. A fee that came in meanwhile changes the list, so they look again.
  const total = m.rows.reduce((n, r) => n + r.net, 0);
  if (Math.round(Number(text(f, "seen", 20))) !== Math.round(total)) redirect(page(year, month, "&error=changed"));

  const now = new Date();
  const last = `${key}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, "0")}`;
  // An advance is a part of the salary that was paid early, so it is a cost of the month too.
  const cost = m.rows.reduce((n, r) => n + r.earned + r.hand.bonus - r.hand.deduction, 0);
  const expenseId = randomUUID();
  await prisma.$transaction([
    prisma.salaryMonth.create({ data: { key, expenseId } }),
    ...m.rows.map((r) => {
      const fixed = { lines: r.lines, name: r.name, job: r.job, earned: r.earned, net: r.net, approvedAt: now, approvedBy: user.name };
      return prisma.salary.upsert({ where: { staffId_year_month: { staffId: r.staffId, year, month } }, update: fixed, create: { staffId: r.staffId, year, month, ...fixed } });
    }),
    prisma.expense.create({ data: { id: expenseId, title: `Salaries, ${m.label}`, category: "Salaries", amount: Math.max(cost, 0), date: parseDateInput(last < today ? last : today), notes: `${m.rows.length} ${m.rows.length === 1 ? "person" : "people"}, made by the approval` } }),
  ]);
  refresh();
  const payFor = text(f, "payFor");
  const opened = payFor ? await prisma.salary.findUnique({ where: { staffId_year_month: { staffId: payFor, year, month } }, select: { id: true } }) : null;
  redirect(page(year, month, `&approved=1${opened ? `&pay=${opened.id}` : ""}`));
}

async function paySalary__impl(f: FormData) {
  await requireUser("ADMIN", "money");
  const id = text(f, "id");
  const s = await prisma.salary.findUnique({ where: { id } });
  if (!s?.approvedAt) return;
  const left = (s.net ?? 0) - s.paid, now = amount(f, "amount"), method = text(f, "method", 30);
  if (!now || now > left + 0.5) redirect(page(s.year, s.month, `&pay=${id}&error=pay`));
  // Only if nobody else wrote a payment in the meantime.
  const { count } = await prisma.salary.updateMany({ where: { id, paid: s.paid }, data: { paid: Math.min(s.paid + now, s.net ?? 0), paidAt: new Date(), paidMethod: (PAYMENT_METHODS as readonly string[]).includes(method) ? method : null } });
  refresh();
  redirect(page(s.year, s.month, count ? "&paid=1" : `&pay=${id}&error=changed`));
}

export async function saveStaff(f: FormData) { return guard(() => recorded(staffChanged, f, () => saveStaff__impl(f))); }
export async function saveHand(f: FormData) { return guard(() => recorded(salaryChanged, f, () => saveHand__impl(f))); }
export async function approveMonth(f: FormData) { return guard(() => recorded(salaryApproved, f, () => approveMonth__impl(f))); }
export async function paySalary(f: FormData) { return guard(() => recorded(salaryPaid, f, () => paySalary__impl(f))); }
