import { sessionFor } from "@/lib/auth";
import { toPdf } from "@/lib/card-out";
import { sheetsOf } from "@/lib/cards";
import { prisma } from "@/lib/prisma";

const fileName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "card";

/** ?batch= everything that was issued together (cards on A4), ?id= one card or certificate. A student gets only the student's own. */
export async function GET(req: Request) {
  const user = await sessionFor("cards");
  if (!user || (user.role !== "ADMIN" && user.role !== "STUDENT")) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams, id = q.get("id") ?? "", batch = q.get("batch") ?? "";
  let where: Parameters<typeof sheetsOf>[0];
  if (user.role === "STUDENT") {
    const me = await prisma.student.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!me || !id) return new Response("Not found", { status: 404 });
    where = { id, studentId: me.id };
  } else if (id) where = { id };
  else if (batch) where = { batch };
  else return new Response("Not found", { status: 404 });
  const found = await sheetsOf(where);
  if (!found) return new Response("Not found", { status: 404 });
  const { sheets, sign, office, rows } = found, title = rows[0].title;
  const pdf = await toPdf(sheets, { logo: office.logo, sign: sign?.data ?? null }, title, !id);
  const name = id ? `${title} ${sheets[0].paper.facts.name}` : `${title} ${sheets.length} students`;
  return new Response(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${fileName(name)}.pdf"`, "Cache-Control": "private, no-store" } });
}
