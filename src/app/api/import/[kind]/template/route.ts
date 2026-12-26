import { getSession } from "@/lib/auth";
import { csvResponse } from "@/lib/export";
import { IMPORTS, isImportKind } from "@/lib/import-kinds";

/** An empty file with the right columns and one example row, which the import leaves out. */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const user = await getSession();
  const { kind } = await params;
  if (!isImportKind(kind)) return new Response("Not found", { status: 404 });
  if (!user || !(user.role === "ADMIN" || (user.role === "TEACHER" && kind === "marks"))) return new Response("Unauthorized", { status: 401 });
  const { columns } = IMPORTS[kind];
  return csvResponse(`${kind === "challans" ? "fees" : kind}-import-template`, [columns.map((c) => c.name), columns.map((c) => c.example)]);
}
