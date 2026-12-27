"use server";


import { guard } from "@/lib/safe-action";
import { recorded, expenseAdded, expenseDeleted, expenseChanged } from "@/lib/activity";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guard";
import { parseDateInput } from "@/lib/utils";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/finance";

const MAX_AMOUNT = 100_000_000;

function backTo(target: FormDataEntryValue | null, key: string): string {
  const raw = String(target ?? "");
  // Only same-site expense pages, so "//evil.com" can't be used as a redirect.
  const safe =
    raw.startsWith("/admin/expenses") && !raw.startsWith("//") && !raw.includes("\\");
  const base = safe ? raw : "/admin/expenses";
  const clean = base.replace(/([?&])(added|deleted|changed|error|edit)=[^&]*/g, "$1").replace(/&&+/g, "&").replace(/\?&/, "?").replace(/[?&]+$/, "");
  const sep = clean.includes("?") ? "&" : "?";
  return `${clean}${sep}${key}`;
}

async function createExpense__impl(formData: FormData) {
  await requireUser("ADMIN", "money");

  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const category = String(formData.get("category") ?? "");
  const amount = Math.round(Number(formData.get("amount") ?? 0) * 100) / 100;
  const date = String(formData.get("date") ?? "");
  const method = String(formData.get("paymentMethod") ?? "");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);
  const back = formData.get("back");

  if (
    !title ||
    !(EXPENSE_CATEGORIES as readonly string[]).includes(category) ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > MAX_AMOUNT ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    redirect(backTo(back, "error=required"));
  }

  await prisma.expense.create({
    data: {
      title,
      category,
      amount,
      date: parseDateInput(date),
      paymentMethod: (PAYMENT_METHODS as readonly string[]).includes(method) ? method : null,
      notes: notes || null,
    },
  });

  revalidatePath("/admin/expenses");
  revalidatePath("/admin/reports");
  redirect(backTo(back, "added=1"));
}

async function updateExpense__impl(formData: FormData) {
  await requireUser("ADMIN", "money");
  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const category = String(formData.get("category") ?? "");
  const amount = Math.round(Number(formData.get("amount") ?? 0) * 100) / 100;
  const date = String(formData.get("date") ?? "");
  const method = String(formData.get("paymentMethod") ?? "");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);
  const back = formData.get("back");
  if (!id || !title || !(EXPENSE_CATEGORIES as readonly string[]).includes(category) || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    redirect(backTo(back, `edit=${encodeURIComponent(id)}&error=required`));
  }
  const data = { title, category, amount, date: parseDateInput(date), paymentMethod: (PAYMENT_METHODS as readonly string[]).includes(method) ? method : null, notes: notes || null };
  // The expense of approved salaries belongs to those salaries.
  if (await prisma.salaryMonth.count({ where: { expenseId: id } })) redirect(backTo(back, "error=salary"));
  await prisma.expense.updateMany({ where: { id }, data });
  revalidatePath("/admin/expenses");
  revalidatePath("/admin/reports");
  redirect(backTo(back, "changed=1"));
}

async function deleteExpense__impl(formData: FormData) {
  await requireUser("ADMIN", "money", true);

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  // The expense of approved salaries belongs to those salaries.
  if (await prisma.salaryMonth.count({ where: { expenseId: id } })) return;
  await prisma.expense.deleteMany({ where: { id } });

  revalidatePath("/admin/expenses");
  revalidatePath("/admin/reports");
  redirect(backTo(formData.get("back"), "deleted=1"));
}

// Friendly errors instead of the crash page (see lib/safe-action.ts).
export async function createExpense(...args: Parameters<typeof createExpense__impl>) {
  return guard(() => recorded(expenseAdded, args[0], () => createExpense__impl(...args)));
}

export async function deleteExpense(...args: Parameters<typeof deleteExpense__impl>) {
  return guard(() => recorded(expenseDeleted, args[0], () => deleteExpense__impl(...args)));
}

export async function updateExpense(f: FormData) {
  return guard(() => recorded(expenseChanged, f, () => updateExpense__impl(f)));
}
