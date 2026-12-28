"use server";


import { guard } from "@/lib/safe-action";
import { recorded, challanIssued, challanPaid, challanDeleted, challanChanged } from "@/lib/activity";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guard";
import { parseDateInput } from "@/lib/utils";
import { monthName, nextChallanNo, payableAmount } from "@/lib/challan";

function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}

// Largest single fee line / late fee accepted (guards against typos like
// 1e400 = Infinity or an extra row of zeros).
const MAX_AMOUNT = 10_000_000;

function readAmount(value: FormDataEntryValue | null): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100) / 100;
}

function backWithMessage(target: string, key: string): string {
  // Only same-site admin paths, so "//evil.com" can't be used as a redirect.
  const safe =
    target.startsWith("/admin/") && !target.startsWith("//") && !target.includes("\\");
  const base = safe ? target : "/admin/challans";
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${key}=1`;
}

// Most challans generated in one go (one whole course at a time).
const MAX_BATCH = 500;

async function createChallan__impl(formData: FormData) {
  await requireUser("ADMIN", "fees");

  // Several students can be ticked at once; "studentId" is the old single field.
  const studentIds = Array.from(
    new Set(
      [...formData.getAll("studentIds"), ...formData.getAll("studentId")]
        .map((v) => String(v).trim())
        .filter(Boolean),
    ),
  );
  const feeMonth = Number(formData.get("feeMonth") ?? 0);
  const feeYear = Number(formData.get("feeYear") ?? 0);
  const lateFee = readAmount(formData.get("lateFee"));
  const dueDate = String(formData.get("dueDate") ?? "");

  const labels = formData.getAll("feeLabel").map((v) => String(v).trim());
  const amounts = formData.getAll("feeAmount").map((v) => readAmount(v));
  const items: { label: string; amount: number }[] = [];
  for (let i = 0; i < Math.max(labels.length, amounts.length); i++) {
    const amount = amounts[i] ?? 0;
    if (amount <= 0) continue;
    const label = (labels[i] || "Fee").slice(0, 80);
    items.push({ label, amount });
  }
  const validMonth = Number.isInteger(feeMonth) && feeMonth >= 1 && feeMonth <= 12;
  const validYear = Number.isInteger(feeYear) && feeYear >= 2000 && feeYear <= 2100;
  if (
    studentIds.length === 0 ||
    studentIds.length > MAX_BATCH ||
    !validMonth ||
    !validYear ||
    (items.length === 0 && !(formData.get("useBatchFee") === "yes" && formData.get("batchId"))) ||
    items.length > 20 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)
  ) {
    redirect("/admin/challans?error=required");
  }
  if (lateFee > MAX_AMOUNT || items.some((it) => it.amount > MAX_AMOUNT)) {
    redirect("/admin/challans?error=required");
  }

  const found = await prisma.student.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, exitReason: true },
  });
  if (found.length === 0) {
    redirect("/admin/challans?error=student");
  }
  // Dropout / passout students never get new challans; skip them.
  const eligible = found.filter(
    (s) => s.exitReason !== "DROPOUT" && s.exitReason !== "PASSOUT",
  );
  if (eligible.length === 0) {
    redirect("/admin/challans?error=inactive");
  }
  const skipped = studentIds.length - eligible.length;

  // Billing a batch: its students must be in it now, and the challan remembers the batch.
  const batchId = String(formData.get("batchId") ?? "").trim() || null;
  const batch = batchId ? await prisma.batch.findUnique({ where: { id: batchId }, select: { id: true, status: true, fee: true } }) : null;
  if (batchId && (!batch || batch.status !== "ACTIVE")) redirect("/admin/challans?error=batch");
  const ownFee = new Map<string, number | null>();
  if (batch) {
    const inBatch = await prisma.batchStudent.findMany({ where: { batchId: batch.id, leftAt: null, studentId: { in: eligible.map((s) => s.id) } }, select: { studentId: true, fee: true } });
    for (const m of inBatch) ownFee.set(m.studentId, m.fee);
    const outside = eligible.filter((s) => !ownFee.has(s.id));
    if (outside.length) redirect("/admin/challans?error=batch");
  }
  // With "Monthly Fee from the batch", that line is each student's own fee, else the batch fee, else what was typed.
  const useBatchFee = batch !== null && formData.get("useBatchFee") === "yes";
  const linesFor = (studentId: string) => {
    if (!useBatchFee) return items;
    const fee = ownFee.get(studentId) ?? batch!.fee;
    if (fee == null) return items;
    const i = items.findIndex((it) => it.label === "Monthly Fee");
    const lines = i >= 0 ? items.map((it, k) => (k === i ? { ...it, amount: fee } : it)) : [{ label: "Monthly Fee", amount: fee }, ...items];
    return lines.filter((it) => it.amount > 0);
  };

  if (eligible.some((s) => linesFor(s.id).length === 0)) redirect("/admin/challans?error=required");

  const titleOf = (lines: { label: string }[]) => `${lines.map((it) => it.label).join(", ")} - ${monthName(feeMonth - 1)} ${feeYear}`;
  const due = parseDateInput(dueDate);

  let created = 0, range = "";
  for (let attempt = 0; attempt < 3 && created === 0; attempt++) {
    // Reserve a run of sequential numbers starting from the next free one.
    const first = await nextChallanNo();
    const prefix = first.slice(0, first.lastIndexOf("-") + 1);
    const start = Number(first.slice(prefix.length));
    try {
      const result = await prisma.challan.createMany({
        data: eligible.map((s, i) => {
          const lines = linesFor(s.id);
          return {
            challanNo: `${prefix}${String(start + i).padStart(4, "0")}`,
            studentId: s.id,
            batchId: batch?.id ?? null,
            title: titleOf(lines),
            feeMonth,
            feeYear,
            amount: lines.reduce((sum, it) => sum + it.amount, 0),
            items: lines,
            lateFee,
            dueDate: due,
          };
        }),
      });
      created = result.count;
      range = `&from=${prefix}${String(start).padStart(4, "0")}&to=${prefix}${String(start + eligible.length - 1).padStart(4, "0")}`;
    } catch (e) {
      // Someone else took one of the numbers meanwhile: nothing was saved
      // (createMany is a single statement), so try again with fresh numbers.
      if (!isUniqueViolation(e)) throw e;
    }
  }

  if (created === 0) {
    redirect("/admin/challans?error=number");
  }

  revalidatePath("/admin/challans");
  revalidatePath("/student/challans");
  revalidatePath("/admin/reports");
  redirect(`/admin/challans?created=${created}${skipped ? `&skipped=${skipped}` : ""}${range}`);
}

async function markChallanPaid__impl(formData: FormData) {
  await requireUser("ADMIN", "fees");

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const challan = await prisma.challan.findUnique({ where: { id } });
  if (!challan) return;
  // Already paid: keep the original paid date/amount instead of overwriting.
  if (challan.status === "PAID") {
    redirect(backWithMessage(String(formData.get("back") ?? ""), "paid"));
  }

  await prisma.challan.update({
    where: { id },
    data: {
      status: "PAID",
      paidAmount: payableAmount(challan),
      paidDate: new Date(),
      paymentMethod: challan.paymentMethod ?? "Cash",
    },
  });

  revalidatePath("/admin/challans");
  revalidatePath("/student/challans");
  redirect(backWithMessage(String(formData.get("back") ?? ""), "paid"));
}

/** Changes a challan. A paid challan keeps its money and month; only the due date and notes can change. */
async function updateChallan__impl(formData: FormData) {
  await requireUser("ADMIN", "fees");
  const id = String(formData.get("id") ?? "");
  const back = String(formData.get("back") ?? "");
  const c = id ? await prisma.challan.findUnique({ where: { id } }) : null;
  if (!c) redirect(backWithMessage(back, "missing"));
  const again = (key: string) => { const b = backWithMessage(back, "x").replace(/[?&]x=1$/, ""); return `${b}${b.includes("?") ? "&" : "?"}edit=${id}&error=${key}`; };
  const dueDate = String(formData.get("dueDate") ?? "");
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500) || null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(Date.parse(dueDate))) redirect(again("editdue"));
  const data: Record<string, unknown> = { dueDate: parseDateInput(dueDate), notes };
  if (c.status !== "PAID") {
    const feeMonth = Number(formData.get("feeMonth") ?? 0), feeYear = Number(formData.get("feeYear") ?? 0);
    const lateFee = readAmount(formData.get("lateFee"));
    const labels = formData.getAll("feeLabel").map((v) => String(v).trim());
    const amounts = formData.getAll("feeAmount").map((v) => readAmount(v));
    const items: { label: string; amount: number }[] = [];
    for (let i = 0; i < Math.max(labels.length, amounts.length); i++) {
      const amount = amounts[i] ?? 0;
      if (amount > 0) items.push({ label: (labels[i] || "Fee").slice(0, 80), amount });
    }
    const amount = Math.round(items.reduce((n, it) => n + it.amount, 0) * 100) / 100;
    const okMonth = Number.isInteger(feeMonth) && feeMonth >= 1 && feeMonth <= 12 && Number.isInteger(feeYear) && feeYear >= 2000 && feeYear <= 2100;
    if (!okMonth || !items.length || items.length > 20 || amount > MAX_AMOUNT || lateFee > MAX_AMOUNT) redirect(again("editamount"));
    // Money already received cannot become more than the new amount.
    if (amount + lateFee < c.paidAmount - 0.5) redirect(again("editless"));
    const due = parseDateInput(dueDate);
    const payable = payableAmount({ amount, lateFee, status: "UNPAID", dueDate: due });
    const status = c.paidAmount <= 0 ? "UNPAID" : c.paidAmount >= payable - 0.5 ? "PAID" : "PARTIAL";
    Object.assign(data, { items, amount, lateFee, feeMonth, feeYear, title: `${items.map((it) => it.label).join(", ")} - ${monthName(feeMonth - 1)} ${feeYear}`, status, ...(status === "PAID" ? { paidDate: c.paidDate ?? new Date() } : {}) });
  }
  // Only if nobody changed it in the meantime.
  const { count } = await prisma.challan.updateMany({ where: { id, updatedAt: c.updatedAt }, data });
  revalidatePath("/admin/challans");
  revalidatePath("/student/challans");
  revalidatePath("/admin/reports");
  redirect(count ? backWithMessage(back, "changed") : again("editchanged"));
}

async function deleteChallan__impl(formData: FormData) {
  await requireUser("ADMIN", "fees", true);

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const challan = await prisma.challan.findUnique({ where: { id }, select: { challanNo: true } });
  if (!challan) return;

  await prisma.challan.delete({ where: { id } });

  revalidatePath("/admin/challans");
  revalidatePath("/student/challans");
  redirect(backWithMessage(String(formData.get("back") ?? ""), "deleted"));
}

// Friendly errors instead of the crash page (see lib/safe-action.ts).
export async function createChallan(...args: Parameters<typeof createChallan__impl>) {
  return guard(() => recorded(challanIssued, args[0], () => createChallan__impl(...args)));
}

export async function markChallanPaid(...args: Parameters<typeof markChallanPaid__impl>) {
  return guard(() => recorded(challanPaid, args[0], () => markChallanPaid__impl(...args)));
}

export async function deleteChallan(...args: Parameters<typeof deleteChallan__impl>) {
  return guard(() => recorded(challanDeleted, args[0], () => deleteChallan__impl(...args)));
}

/** Notes that the office opened a reminder for this student, so nobody is messaged twice by mistake. */
export async function noteReminder(studentId: string) {
  await requireUser("ADMIN", "fees");
  if (typeof studentId !== "string" || !(await prisma.student.count({ where: { id: studentId } }))) return;
  await prisma.feeReminder.upsert({ where: { studentId }, create: { studentId, at: new Date() }, update: { at: new Date() } });
  revalidatePath("/admin/challans");
}

export async function updateChallan(f: FormData) {
  return guard(() => recorded(challanChanged, f, () => updateChallan__impl(f)));
}
