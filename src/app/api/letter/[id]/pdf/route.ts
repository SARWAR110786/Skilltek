import { sessionFor } from "@/lib/auth";
import { letterPdf } from "@/lib/letter-pdf";
import { writeLetter, type LetterKind } from "@/lib/letters";
import { prisma } from "@/lib/prisma";

/** A letter as PDF, only for the office. The id "sample" shows the letterhead with example words. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await sessionFor("money");
  if (!user || user.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  let pdf: Uint8Array, name = "letterhead";
  if (id === "sample") {
    const institute = (await prisma.setting.findFirst({ select: { instituteName: true } }))?.instituteName ?? "";
    const who = { title: "Mr.", name: "Sample Name", job: "Teacher" };
    pdf = await letterPdf({ kind: "OFFER", refNo: "SAMPLE", date: new Date(), toTitle: who.title, toName: who.name, job: who.job, subject: "This is only an example", body: writeLetter("OFFER", { ...who, institute }, { start: "2027-01-01", salary: "30000", hours: "Monday to Saturday, 9 am to 5 pm", probation: "3" }), signName: user.name, signJob: "" }, new URL(req.url).searchParams.get("design") === "ours");
  } else {
    const l = await prisma.letter.findUnique({ where: { id } });
    if (!l) return new Response("Not found", { status: 404 });
    pdf = await letterPdf({ ...l, kind: l.kind as LetterKind });
    name = `${l.subject}-${l.toName}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "letter";
  }
  return new Response(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}.pdf"`, "Cache-Control": "private, no-store" } });
}
