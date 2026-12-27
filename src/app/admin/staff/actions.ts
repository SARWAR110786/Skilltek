"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recorded, staffLoginDeleted, staffLoginSaved } from "@/lib/activity";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { guard } from "@/lib/safe-action";
import { AREAS } from "@/lib/staff-areas";
import { normalizePhone } from "@/lib/validation";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function save__impl(f: FormData) {
  await requireUser("ADMIN");
  const id = text(f, "id"), name = text(f, "name"), email = text(f, "email").toLowerCase(), password = text(f, "password"), typed = text(f, "phone"), phone = typed ? normalizePhone(typed) : null;
  const areas = AREAS.map((a) => a.key as string).filter((k) => f.getAll("area").includes(k));
  const back = (error: string) => redirect(`/admin/staff?error=${error}${id ? `&edit=${encodeURIComponent(id)}` : ""}`);
  if (name.length < 2 || name.length > 80) return back("name");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return back("mail");
  if (typed && !phone) return back("phone");
  if ((!id || password) && (password.length < 8 || password.length > 72)) return back("password");
  if (password && phone && password.replace(/\D/g, "").slice(-10) === phone.replace(/\D/g, "").slice(-10)) return back("easy");
  if (!areas.length) return back("areas");
  const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (taken && taken.id !== id) return back("taken");
  const limits = { job: text(f, "job").slice(0, 40), areas, mayDelete: Boolean(f.get("mayDelete")) }, hash = password ? await bcrypt.hash(password, 10) : null;
  if (id) {
    // Only a login that is already staff: the owner, a teacher or a student can never be changed here.
    const found = await prisma.user.findFirst({ where: { id, role: "ADMIN", staffLogin: { isNot: null } }, select: { id: true } });
    if (!found) redirect("/admin/staff");
    await prisma.user.update({ where: { id }, data: { name, email, phone, status: f.get("active") ? "ACTIVE" : "INACTIVE", ...(hash ? { password: hash } : {}), staffLogin: { update: limits } } });
  } else {
    // One write: a login without its limits would be an owner.
    await prisma.user.create({ data: { name, email, phone, password: hash!, role: "ADMIN", staffLogin: { create: limits } } });
  }
  revalidatePath("/admin/staff");
  redirect(`/admin/staff?${id ? "updated" : "created"}=1`);
}

async function remove__impl(f: FormData) {
  await requireUser("ADMIN");
  await prisma.user.deleteMany({ where: { id: text(f, "id"), role: "ADMIN", staffLogin: { isNot: null } } });
  revalidatePath("/admin/staff");
  redirect("/admin/staff?deleted=1");
}

export async function saveStaffLogin(f: FormData) { return guard(() => recorded(staffLoginSaved, f, () => save__impl(f))); }
export async function removeStaffLogin(f: FormData) { return guard(() => recorded(staffLoginDeleted, f, () => remove__impl(f))); }
