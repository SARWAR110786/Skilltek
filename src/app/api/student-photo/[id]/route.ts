import { sessionFor } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** A student's photo: for the office and for the student. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await sessionFor("cards");
  if (!user || (user.role !== "ADMIN" && user.role !== "STUDENT")) return new Response("Unauthorized", { status: 401 });
  const photo = await prisma.studentPhoto.findFirst({ where: { studentId: (await params).id, ...(user.role === "STUDENT" ? { student: { userId: user.id } } : {}) }, select: { data: true } });
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(photo.data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400", "Content-Security-Policy": "default-src 'none'" } });
}
