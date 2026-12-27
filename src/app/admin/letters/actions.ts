"use server";

import { PDFDocument } from "pdf-lib";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { letterDeleted, letterSaved, letterheadSaved, recorded } from "@/lib/activity";
import { requireUser } from "@/lib/guard";
import { FIELDS, TITLES, isLetterKind } from "@/lib/letters";
import { prisma } from "@/lib/prisma";
import { ROLL_PREFIX } from "@/lib/roll-number";
import { guard } from "@/lib/safe-action";
import { dateInputValue, parseDateInput } from "@/lib/utils";

const PAGE = "/admin/letters";
const text = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);

/** EAS/HR/2026/001, one row of numbers for each year. */
async function nextRef(): Promise<string> {
  const start = `${ROLL_PREFIX}/HR/${dateInputValue().slice(0, 4)}/`;
  const used = await prisma.letter.findMany({ where: { refNo: { startsWith: start } }, select: { refNo: true } });
  return start + String(Math.max(0, ...used.map((l) => Number(l.refNo.slice(start.length)) || 0)) + 1).padStart(3, "0");
}

async function saveLetter__impl(f: FormData) {
  await requireUser("ADMIN", "money");
  const id = text(f, "id", 40), kind = text(f, "kind", 20), date = text(f, "date", 10), title = text(f, "toTitle", 10);
  const back = (error: string) => redirect(`${PAGE}?error=${error}${id ? `&edit=${id}` : ""}`);
  if (!isLetterKind(kind)) return back("required");
  // "t:" is a teacher who is not in People and pay yet: the letter keeps the name only.
  const staffId = text(f, "staffId", 40).replace(/^t:.*/, "") || null;
  if (staffId && !(await prisma.staff.count({ where: { id: staffId } }))) return back("person");
  const data = {
    kind, staffId, toTitle: (TITLES as readonly string[]).includes(title) ? title : "", toName: text(f, "toName", 80), job: text(f, "job", 80),
    subject: text(f, "subject", 100), body: String(f.get("body") ?? "").replace(/\r/g, "").trim().slice(0, 8000), signName: text(f, "signName", 80), signJob: text(f, "signJob", 80),
    details: Object.fromEntries(FIELDS.filter((x) => x.for.includes(kind)).map((x) => [x.key, text(f, x.key, 1000)]).filter(([, v]) => v)),
  };
  if (data.toName.length < 2 || !data.subject || data.body.length < 20 || data.signName.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return back("required");
  const all = { ...data, date: parseDateInput(date) };
  let saved = id;
  if (id) await prisma.letter.update({ where: { id }, data: all });
  else {
    for (let tries = 0; ; tries++) {
      try { saved = (await prisma.letter.create({ data: { ...all, refNo: await nextRef() }, select: { id: true } })).id; break; } catch (e) {
        // Two people wrote a letter in the same second: take the next number.
        if ((e as { code?: string }).code !== "P2002" || tries > 3) throw e;
      }
    }
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=${saved}`);
}

async function deleteLetter__impl(f: FormData) {
  await requireUser("ADMIN", "money", true);
  await prisma.letter.deleteMany({ where: { id: text(f, "id", 40) } });
  revalidatePath(PAGE);
  redirect(`${PAGE}?deleted=1`);
}

const cm = (f: FormData, k: string, low: number, high: number, usual: number) => { const n = Number(text(f, k, 6)); return Number.isFinite(n) && n >= low && n <= high ? n : usual; };

async function saveLetterhead__impl(f: FormData) {
  await requireUser("ADMIN", "money");
  const file = f.get("file"), room = { topCm: cm(f, "topCm", 1, 15, 5), bottomCm: cm(f, "bottomCm", 1, 10, 3), useOwn: f.get("useOwn") !== "no" };
  if (file instanceof File && file.size > 0) {
    if (file.size > 4_000_000) redirect(`${PAGE}?error=bigfile&letterhead=1`);
    const data = new Uint8Array(await file.arrayBuffer());
    const type = data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46 ? "pdf" : data[0] === 0xff && data[1] === 0xd8 ? "jpg" : "";
    // Try it now, so a broken or locked file is refused here and not when a letter is opened.
    let good = Boolean(type);
    try {
      const test = await PDFDocument.create();
      if (type === "pdf") { const [p] = await test.embedPdf(data, [0]); test.addPage([p.width, p.height]).drawPage(p); good = p.width >= 400 && p.width <= 900 && p.height >= 550 && p.height <= 1300; }
      else if (type === "jpg") test.addPage().drawImage(await test.embedJpg(data));
      await test.save();
    } catch { good = false; }
    if (!good) redirect(`${PAGE}?error=letterhead&letterhead=1`);
    const row = { data, type, fileName: file.name.slice(0, 120), ...room, useOwn: true };
    await prisma.letterhead.upsert({ where: { id: "own" }, create: row, update: row });
  } else {
    const { count } = await prisma.letterhead.updateMany({ data: room });
    if (!count && room.useOwn) redirect(`${PAGE}?error=nofile&letterhead=1`);
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}?letterheadSaved=1`);
}

export async function saveLetter(f: FormData) { return guard(() => recorded(letterSaved, f, () => saveLetter__impl(f))); }
export async function deleteLetter(f: FormData) { return guard(() => recorded(letterDeleted, f, () => deleteLetter__impl(f))); }
export async function saveLetterhead(f: FormData) { return guard(() => recorded(letterheadSaved, f, () => saveLetterhead__impl(f))); }
