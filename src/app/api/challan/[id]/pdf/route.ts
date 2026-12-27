import { NextResponse } from "next/server";
import { sessionFor } from "@/lib/auth";
import { pdfLogo } from "@/lib/brand";
import { challanPdf } from "@/lib/challan-pdf";
import { slipColour, slipOf, slipParts } from "@/lib/challan-slip";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await sessionFor("fees");
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const { id } = await params;
  const [challan, setting] = await Promise.all([
    prisma.challan.findUnique({
      where: { id },
      include: slipParts,
    }),
    prisma.setting.findFirst(),
  ]);

  if (!challan) return new NextResponse("Not found", { status: 404 });

  if (user.role !== "ADMIN") {
    if (user.role === "STUDENT") {
      const sp = await prisma.student.findUnique({ where: { userId: user.id } });
      if (!sp || sp.id !== challan.studentId) {
        return new NextResponse("Forbidden", { status: 403 });
      }
    } else {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  const bytes = await challanPdf(slipOf(challan, setting), slipColour(setting), pdfLogo);

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename=challan-${challan.challanNo}.pdf`,
      "Cache-Control": "private, no-store",
    },
  });
}
