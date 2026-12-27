import { sessionFor } from "@/lib/auth";
import { DESIGNS, kindOf, type Facts } from "@/lib/card-kinds";
import { draw } from "@/lib/card-draw";
import { measure, toSvg } from "@/lib/card-out";
import { factsOf, lastSign, office, paper, readLook, studentFacts } from "@/lib/cards";
import { prisma } from "@/lib/prisma";
import { dateInputValue, parseDateInput } from "@/lib/utils";

const SAMPLE = { admissionNo: "ROLL-26-001-01", cnic: "41409-1234567-1", dateOfBirth: new Date("2005-03-12"), gender: "MALE", address: "Main Road, Thatta", guardianName: "Father Name", guardianPhone: "0300-1234567", admissionDate: new Date("2026-07-01"), user: { name: "Student Name", phone: "0301-7654321" }, course: { title: "Course Name", durationMonths: 6 } };
const date = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? parseDateInput(v) : null);

/** All designs with the choices of the office, drawn for one student. Nothing is saved. */
export async function GET(req: Request) {
  const user = await sessionFor("cards");
  if (!user || user.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams, id = q.get("student") ?? "";
  const [o, sign, student] = await Promise.all([office(), lastSign(), id ? prisma.student.findUnique({ where: { id }, select: { ...studentFacts, photo: { select: { updatedAt: true } } } }) : null]);
  const read = readLook((k) => q.get(k) ?? "", o.colour);
  if (!read) return new Response("Not found", { status: 404 });
  const facts: Facts = factsOf(student ?? SAMPLE, new Set(read.on), date(q.get("valid"))), photo = read.look.photo && student?.photo ? `/api/student-photo/${id}?v=${student.photo.updatedAt.getTime()}` : null;
  const urls = { logo: o.logoUrl, photo, sign: sign?.data ? `/api/cards/sign?v=${sign.id}` : null }, on = date(q.get("date")) ?? parseDateInput(dateInputValue());
  const designs = Object.fromEntries(DESIGNS[kindOf(read.look.kind)!.group].map((d) => [d.key, toSvg(draw(paper(o, sign, { ...read.look, design: d.key }, facts, on, Boolean(photo)), measure), `${d.key}-`, urls)]));
  const back = read.look.back ? toSvg(draw(paper(o, sign, read.look, facts, on, false), measure, "back"), "back-", urls) : null;
  return Response.json({ designs, back }, { headers: { "Cache-Control": "private, no-store" } });
}
