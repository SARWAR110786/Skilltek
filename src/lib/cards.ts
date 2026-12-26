import { logoBytes } from "@/lib/brand";
import { prisma } from "@/lib/prisma";
import type { Institute, Paper } from "@/lib/card-draw";
import { COLOURS, DESIGNS, FIELDS, kindOf, type Facts, type Look } from "@/lib/card-kinds";
import { qrOf, type Sheet } from "@/lib/card-out";
import { formatDate } from "@/lib/utils";

/** Width divided by height of a PNG or JPG picture. */
function ratio(b: Uint8Array): number | null {
  const v = Buffer.from(b);
  if (v.length > 24 && v.readUInt32BE(0) === 0x89504e47) return v.readUInt32BE(16) / v.readUInt32BE(20) || null;
  for (let i = 2; i + 9 < v.length && v[i] === 0xff; i += 2 + v.readUInt16BE(i + 2)) if (v[i + 1] >= 0xc0 && v[i + 1] <= 0xc3) return v.readUInt16BE(i + 7) / v.readUInt16BE(i + 5) || null;
  return null;
}

export type Office = { name: string; address: string; phone: string; email: string; verify: string; logo: Uint8Array | null; logoUrl: string | null; colour: string };
/** The institute as it is printed on every card. */
export async function office(): Promise<Office> {
  const setting = await prisma.setting.findFirst();
  return { name: setting?.instituteName || "SkillTek", address: setting?.address ?? "", phone: setting?.phone ?? "", email: setting?.email ?? "", verify: "https://theskilltek.com/verify", logo: logoBytes(), logoUrl: "/api/cards/logo", colour: COLOURS[0].key };
}

export type Sign = { id: string; name: string; job: string; data: Uint8Array | null };
export const lastSign = (): Promise<Sign | null> => prisma.cardSign.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true, name: true, job: true, data: true } });

export const studentFacts = { id: true, admissionNo: true, cnic: true, dateOfBirth: true, gender: true, address: true, guardianName: true, guardianPhone: true, admissionDate: true, user: { select: { name: true, phone: true } }, course: { select: { title: true, durationMonths: true } } } as const;
type Row = { admissionNo: string; cnic: string | null; dateOfBirth: Date | null; gender: string | null; address: string | null; guardianName: string | null; guardianPhone: string | null; admissionDate: Date; user: { name: string; phone: string | null }; course: { title: string; durationMonths: number } | null };
const day = (d: Date) => formatDate(d).replace(/^0/, "");
export function factsOf(s: Row, on: Set<string>, valid: Date | null): Facts {
  const all: Facts = {
    name: s.user.name, roll: s.admissionNo, father: s.guardianName ?? "", gender: (s.gender ?? "").toUpperCase(), course: s.course?.title ?? "", months: s.course ? String(s.course.durationMonths) : "", cnic: s.cnic ?? "",
    dob: s.dateOfBirth ? day(s.dateOfBirth) : "", phone: s.user.phone ?? "", emergency: s.guardianPhone ?? "", address: s.address ?? "", joined: day(s.admissionDate), valid: valid ? day(valid) : "",
  };
  return Object.fromEntries(Object.entries(all).filter(([k, v]) => v && (k === "name" || k === "roll" || (k === "gender" ? on.has("father") : on.has(k))))) as Facts;
}

/** The choices of the office, checked. Anything unknown becomes the usual choice. */
export function readLook(get: (k: string) => string, usualColour: string): { look: Look; on: string[] } | null {
  const kind = kindOf(get("kind")); if (!kind) return null;
  const known = new Set(FIELDS.filter((f) => !f.for || f.for === kind.group).map((f) => f.key)), on = get("on").split(",").filter((k) => known.has(k));
  const design = DESIGNS[kind.group].find((d) => d.key === get("design"))?.key ?? DESIGNS[kind.group][0].key, colour = get("colour").toLowerCase();
  return { on, look: { kind: kind.key, title: get("title").trim().slice(0, 60) || kind.title, design, portrait: get("portrait") === "yes", colour: COLOURS.some((c) => c.key === colour) || colour === usualColour ? colour : usualColour, words: kind.group === "certificate" ? get("words").replace(/\s+/g, " ").replace(/\*\*+/g, "").trim().slice(0, 300) : "", back: kind.group === "card" && get("back") === "yes", qr: on.includes("qr"), photo: on.includes("photo") } };
}

export function paper(o: Office, sign: Sign | null, look: Look, facts: Facts, date: Date, photo: boolean): Paper {
  const institute: Institute = { name: o.name, address: o.address, phone: o.phone, email: o.email, check: o.verify.replace(/^https?:\/\//, ""), logo: o.logo && ratio(o.logo), sign: sign?.data ? ratio(sign.data) : null, signName: sign?.name ?? "", signJob: sign?.job ?? "" };
  return { look, facts, date: day(date), photo, qr: look.qr ? qrOf(`${o.verify}?roll=${encodeURIComponent(facts.roll)}`) : null, institute };
}

const issued = { id: true, title: true, look: true, facts: true, date: true, studentId: true, sign: { select: { id: true, name: true, job: true, data: true } }, student: { select: { photo: { select: { data: true } } } } } as const;
/** Issued cards, ready for the PDF. Cards with different signatures are kept apart by the caller. */
export async function sheetsOf(where: { batch: string } | { id: string; studentId?: string }) {
  const rows = await prisma.issuedCard.findMany({ where, select: issued, orderBy: [{ student: { admissionNo: "asc" } }] });
  if (!rows.length) return null;
  const o = await office(), sign = rows[0].sign;
  const sheets: Sheet[] = rows.map((r) => { const look = r.look as unknown as Look, photo = look.photo ? r.student.photo?.data ?? null : null; return { paper: paper(o, sign, look, r.facts as unknown as Facts, r.date, Boolean(photo)), photo }; });
  return { sheets, sign, office: o, rows };
}
