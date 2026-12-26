import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { pdfLogo } from "@/lib/brand";
import { challanItems, feePeriodLabel, payableAmount } from "@/lib/challan";
import { challanPdf } from "@/lib/challan-pdf";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const { id } = await params;
  const [challan, setting] = await Promise.all([
    prisma.challan.findUnique({
      where: { id },
      include: {
        student: {
          include: { user: true, course: { select: { title: true } } },
        },
      },
    }),
    prisma.setting.findUnique({ where: { id: "singleton" } }),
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

  const s = challan.student;
  const bytes = await challanPdf({
    institute: { name: setting?.instituteName || "SkillTek", address: setting?.address ?? "", phone: setting?.phone ?? "", email: setting?.email ?? "" },
    bank: { name: setting?.bankName ?? "", branch: setting?.bankBranch ?? "", title: setting?.bankAccountTitle ?? "", number: setting?.bankAccountNumber ?? "", iban: setting?.bankIban ?? "", note: setting?.paymentInstructions ?? "" },
    student: { name: s.user.name, father: s.guardianName ?? "", roll: s.admissionNo, course: s.course?.title ?? "" },
    challanNo: challan.challanNo, month: feePeriodLabel(challan), issued: challan.createdAt, due: challan.dueDate, items: challanItems(challan),
    amount: challan.amount, lateFee: challan.lateFee, paid: challan.paidAmount, owed: payableAmount(challan) - challan.paidAmount, paidOn: challan.paidDate, done: challan.status === "PAID", currency: setting?.currency ?? "PKR",
  }, "#0a5fe0", pdfLogo);

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename=challan-${challan.challanNo}.pdf`,
      "Cache-Control": "private, no-store",
    },
  });
}
