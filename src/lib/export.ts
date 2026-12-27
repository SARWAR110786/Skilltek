import { pdfLogo } from "@/lib/brand";
import { sessionFor, type SessionUser } from "@/lib/auth";
import type { AreaKey } from "@/lib/staff-areas";
import { slipColour } from "@/lib/challan-slip";
import { prisma } from "@/lib/prisma";
import { tablePdf, type Cell, type TableReport } from "@/lib/table-pdf";

export type { Cell };

export async function getExportAuth(area: AreaKey): Promise<SessionUser | null> {
  const user = await sessionFor(area);
  if (!user) return null;
  if (user.role !== "ADMIN" && user.role !== "TEACHER") return null;
  return user;
}

function escapeCell(value: Cell): string {
  let s = value == null ? "" : String(value);
  // Neutralise spreadsheet formula injection (=, +, -, @, tab, CR at start).
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvString(rows: Cell[][]): string {
  return (
    "\uFEFF" +
    rows.map((row) => row.map(escapeCell).join(",")).join("\r\n") +
    "\r\n"
  );
}

export function csvResponse(filename: string, rows: Cell[][]): Response {
  return new Response(csvString(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/** A list as a PDF with the institute's letterhead (see lib/table-pdf.ts). */
export async function pdfResponse(filename: string, report: TableReport): Promise<Response> {
  const setting = await prisma.setting.findFirst();
  const bytes = await tablePdf(report, { name: setting?.instituteName || "SkillTek", contact: [setting?.address, setting?.phone, setting?.email].filter(Boolean).join(", "), colour: slipColour(setting) }, pdfLogo);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
