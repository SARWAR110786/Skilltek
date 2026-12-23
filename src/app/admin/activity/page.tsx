import Link from "next/link";
import { connection } from "next/server";
import { Alert, Button, Card, PageHeader, Select, Table } from "@/components/ui";
import type { Prisma } from "@/generated/prisma/client";
import { AREAS } from "@/lib/activity";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export const instant = false;

const PAGE = 50;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ area?: string; page?: string }> }) {
  await connection();
  await requireUser("ADMIN");
  const sp = await searchParams;
  const area = sp.area === "deleted" || (sp.area && sp.area in AREAS) ? sp.area : "";
  const page = Math.max(1, Math.floor(Number(sp.page) || 1));
  const where: Prisma.ActivityLogWhereInput = area === "deleted" ? { removed: true } : area ? { area } : {};

  let ready = true;
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    prisma.activityLog.count({ where }),
  ]).catch(() => {
    ready = false;
    return [[], 0] as [never[], number];
  });
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const link = (p: number) => `/admin/activity?${new URLSearchParams({ ...(area ? { area } : {}), page: String(p) })}`;

  return (
    <div>
      <PageHeader title="Activity" subtitle="Who added, changed, deleted or marked something as paid" />
      {!ready && <Alert tone="info">The activity record is not switched on yet. The rest of the portal works as normal.</Alert>}
      <Card>
        <form method="get" className="flex flex-wrap items-center gap-2 px-5 py-4">
          <Select aria-label="Show" name="area" defaultValue={area} className="!w-auto">
            <option value="">Everything</option>
            <option value="deleted">Only deleted things</option>
            {Object.entries(AREAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Button type="submit" size="sm" variant="secondary">Show</Button>
          <span className="ml-auto text-slate-500">{total} {total === 1 ? "line" : "lines"}</span>
        </form>
        <Table head={["What", "Who", "About", "Amount", "When"]}>
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={`px-4 py-3 font-semibold ${r.removed ? "text-rose-700" : "text-slate-900"}`}>{r.action}</td>
              <td className="px-4 py-3">
                <p className="text-slate-800">{r.userName}</p>
                <p className="text-sm text-slate-500">{r.userRole.charAt(0) + r.userRole.slice(1).toLowerCase()}</p>
              </td>
              <td className="max-w-md px-4 py-3">
                <p className="break-words text-slate-800">{r.subject}</p>
                {r.detail && <p className="break-words text-sm text-slate-500">{r.detail}</p>}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-800">{r.amount == null ? "" : formatCurrency(r.amount)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(r.createdAt)}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Nothing here yet. New actions show on this page from now on.</td></tr>}
        </Table>
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
            {page > 1 ? <Link href={link(page - 1)} className="btn-row">Newer</Link> : <span />}
            <span className="text-slate-600">Page {page} of {pages}</span>
            {page < pages ? <Link href={link(page + 1)} className="btn-row">Older</Link> : <span />}
          </nav>
        )}
      </Card>
    </div>
  );
}
