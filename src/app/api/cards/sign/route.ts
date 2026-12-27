import { sessionFor } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** The signature picture, for the office. */
export async function GET(req: Request) {
  const user = await sessionFor("cards");
  if (!user || (user.role !== "ADMIN" && user.role !== "STUDENT")) return new Response("Unauthorized", { status: 401 });
  const id = new URL(req.url).searchParams.get("v") ?? "";
  // A student sees only a signature that is on one of the student's own cards.
  const sign = await prisma.cardSign.findFirst({ where: { id, ...(user.role === "STUDENT" ? { cards: { some: { student: { userId: user.id } } } } : {}) }, select: { data: true } });
  if (!sign?.data) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(sign.data), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400", "Content-Security-Policy": "default-src 'none'" } });
}
