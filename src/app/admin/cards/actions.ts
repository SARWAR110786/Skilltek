"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { cardDeleted, cardsIssued, photoDeleted, photosSaved, recorded, signSaved } from "@/lib/activity";
import { kindOf } from "@/lib/card-kinds";
import { factsOf, lastSign, office, readLook, studentFacts } from "@/lib/cards";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { guard } from "@/lib/safe-action";
import { parseDateInput } from "@/lib/utils";

const text = (f: FormData, k: string, max = 400) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

async function issue__impl(f: FormData) {
  await requireUser("ADMIN", "cards");
  const kind = kindOf(text(f, "kind", 40)), page = kind?.group === "certificate" ? "/admin/cards/certificates" : "/admin/cards";
  const back = (error: string) => redirect(`${page}?error=${error}${kind ? `&kind=${kind.key}` : ""}`);
  const [o, sign] = await Promise.all([office(), lastSign()]), read = readLook((k) => text(f, k), o.colour), date = text(f, "date", 10), valid = text(f, "valid", 10);
  if (!kind || !read) return back("kind");
  if (!isDate(date) || (read.on.includes("valid") && !isDate(valid))) return back("date");
  const ids = [...new Set(f.getAll("student").map(String))].slice(0, 2000);
  if (!ids.length) return back("students");
  const { look, on } = read, students = await prisma.student.findMany({ where: { id: { in: ids } }, select: studentFacts });
  if (!students.length) return back("students");
  const batch = randomUUID(), ticked = new Set(on), until = read.on.includes("valid") ? parseDateInput(valid) : null;
  const saved = { title: look.title, design: look.design, portrait: look.portrait, colour: look.colour, words: look.words, back: look.back, on, valid } as Prisma.InputJsonValue;
  const facts = students.map((s) => ({ studentId: s.id, facts: factsOf(s, ticked, until) as Prisma.InputJsonValue }));
  await prisma.$transaction([
    // The same thing issued again takes the place of the old one, so a student never has it twice.
    prisma.issuedCard.deleteMany({ where: { kind: kind.key, title: look.title, studentId: { in: students.map((s) => s.id) }, ...(look.words ? { look: { path: ["words"], equals: look.words } } : {}) } }),
    prisma.issuedCard.createMany({ data: facts.map((x) => ({ ...x, kind: kind.key, certificate: kind.group === "certificate", title: look.title, look: look as unknown as Prisma.InputJsonValue, date: parseDateInput(date), batch, signId: sign?.id ?? null })) }),
    prisma.cardStyle.upsert({ where: { kind: kind.key }, create: { kind: kind.key, look: saved }, update: { look: saved } }),
  ]);
  revalidatePath("/admin/cards", "layout");
  redirect(`/admin/cards/issued?issued=${batch}`);
}

async function remove__impl(f: FormData) {
  await requireUser("ADMIN", "cards", true);
  const batch = text(f, "batch", 60), id = text(f, "id", 60);
  if (batch || id) await prisma.issuedCard.deleteMany({ where: batch ? { batch } : { id } });
  revalidatePath("/admin/cards", "layout");
  redirect("/admin/cards/issued?deleted=1");
}

async function saveSign__impl(f: FormData) {
  await requireUser("ADMIN", "cards");
  const page = text(f, "page", 40) === "certificates" ? "/admin/cards/certificates" : "/admin/cards", kind = kindOf(text(f, "kind", 40))?.key, q = kind ? `&kind=${kind}` : "";
  const file = f.get("file"), old = await lastSign();
  let data: Uint8Array<ArrayBuffer> | null = f.get("remove") === "yes" ? null : old?.data ? new Uint8Array(old.data) : null;
  if (file instanceof File && file.size > 0) {
    const b = new Uint8Array(await file.arrayBuffer());
    if (b.length > 1_000_000 || b[0] !== 0x89 || b[1] !== 0x50) redirect(`${page}?error=sign${q}`);
    data = b;
  }
  await prisma.cardSign.create({ data: { name: text(f, "name", 60), job: text(f, "job", 60), data } });
  revalidatePath("/admin/cards", "layout");
  redirect(`${page}?signed=1${q}`);
}

/** Small pictures, made ready by the page. The students and the files are in the same order. */
async function savePhotos__impl(f: FormData): Promise<{ error?: string }> {
  await requireUser("ADMIN", "cards");
  const ids = f.getAll("student").map(String), files = f.getAll("photo");
  if (!ids.length || ids.length !== files.length || ids.length > 25) return { error: "Please choose the photos again." };
  const known = new Set((await prisma.student.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((s) => s.id));
  const rows: { studentId: string; data: Uint8Array<ArrayBuffer> }[] = [];
  for (const [i, file] of files.entries()) {
    if (!known.has(ids[i]) || !(file instanceof File) || file.size > 300_000) continue;
    const b = new Uint8Array(await file.arrayBuffer());
    if (b[0] === 0xff && b[1] === 0xd8) rows.push({ studentId: ids[i], data: b });
  }
  if (!rows.length) return { error: "These photos could not be saved. Please use JPG or PNG pictures." };
  await prisma.$transaction(rows.map((r) => prisma.studentPhoto.upsert({ where: { studentId: r.studentId }, create: r, update: { data: r.data } })));
  revalidatePath("/admin/cards", "layout");
  return {};
}
async function deletePhoto__impl(f: FormData) {
  await requireUser("ADMIN", "cards", true);
  await prisma.studentPhoto.deleteMany({ where: { studentId: text(f, "id", 60) } });
  revalidatePath("/admin/cards", "layout");
  redirect("/admin/cards/photos?deleted=1");
}

export async function issueCards(f: FormData) { return guard(() => recorded(cardsIssued, f, () => issue__impl(f))); }
export async function removeCards(f: FormData) { return guard(() => recorded(cardDeleted, f, () => remove__impl(f))); }
export async function saveSign(f: FormData) { return guard(() => recorded(signSaved, f, () => saveSign__impl(f))); }
export async function savePhotos(f: FormData) { return guard(() => recorded(photosSaved, f, () => savePhotos__impl(f))); }
export async function deletePhoto(f: FormData) { return guard(() => recorded(photoDeleted, f, () => deletePhoto__impl(f))); }
