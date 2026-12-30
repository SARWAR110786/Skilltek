import { requireUser } from "@/lib/guard";
import { ImportPanel } from "@/components/import-panel";
import { connection } from "next/server";
import { Download, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, PageHeader, Select, StatCard, Table } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { deleteEnquiry, updateEnquiryStatus } from "./actions";

// Admission forms from the website. (Requests from the Services page are
// stored the same way, with a `service`, and listed separately below.)
async function getData() {
  await connection();
  return prisma.enquiry.findMany({
    orderBy: { createdAt: "desc" },
    include: { course: true },
  });
}

const STATUS = {
  NEW: { label: "New", tone: "amber" },
  CONTACTED: { label: "Contacted", tone: "blue" },
  ADMITTED: { label: "Admitted", tone: "green" },
  CLOSED: { label: "Closed", tone: "gray" },
} as const;

type Row = Awaited<ReturnType<typeof getData>>[number];

/** Table rows as a plain list (the sortable table reads its rows directly). */
function rowsFor(rows: Row[], kind: "admission" | "service") {
  return [
      ...rows.map((e) => {
        const st = STATUS[e.status];
        return (
          <tr key={e.id} className="align-top hover:bg-slate-50">
            <td className="px-4 py-3 font-medium text-slate-800">{e.name}</td>
            <td className="px-4 py-3 text-sm text-slate-500">
              {e.phone && <div>{e.phone}</div>}
              {e.email && <div>{e.email}</div>}
              {!e.phone && !e.email && "—"}
            </td>
            <td className="px-4 py-3 text-slate-600">
              {(kind === "admission" ? e.course?.title : e.service) ?? "—"}
            </td>
            <td className="max-w-xs px-4 py-3 text-sm text-slate-500">{e.message ?? "—"}</td>
            <td className="px-4 py-3 text-sm text-slate-500 lg:whitespace-nowrap">
              {formatDateTime(e.createdAt)}
            </td>
            <td className="px-4 py-3">
              <div className="flex flex-col items-start gap-1.5">
                <span className="in-table"><Badge tone={st.tone}>{st.label}</Badge></span>
                <form action={updateEnquiryStatus} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={e.id} />
                  <Select aria-label={`Status of ${e.name}`} name="status" defaultValue={e.status} className="!min-h-10 !w-auto !py-1">
                    {Object.entries(STATUS).map(([v, s]) => (
                      <option key={v} value={v}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                  <button type="submit" className="btn-row" aria-label={`Save the status of ${e.name}`}>
                    Save
                  </button>
                </form>
              </div>
            </td>
            <td className="px-4 py-3">
              <MoreMenu compact title={`More for ${e.name}`}>
                <ConfirmDelete
                  action={deleteEnquiry}
                  triggerClassName="danger"
                  message={`Delete the ${kind === "admission" ? "admission form" : "request"} from ${e.name}?`}
                  fields={<input type="hidden" name="id" value={e.id} />}
                >
                  <Trash2 aria-hidden="true" /> Delete {kind === "admission" ? "form" : "request"}
                </ConfirmDelete>
              </MoreMenu>
            </td>
          </tr>
        );
      }),
      ...(rows.length === 0
        ? [
            <tr key="empty">
              <td colSpan={7} className="px-4 py-10 text-center text-base text-slate-500">
                {kind === "admission" ? "No admission forms yet." : "No service requests yet."}
              </td>
            </tr>,
          ]
        : []),
  ];
}

function DownloadButtons({ type }: { type: "admission" | "service" }) {
  const cls =
    "btn-row";
  return (
    <div className="flex shrink-0 gap-2">
      <a href={`/api/export/admissions?type=${type}&format=csv`} className={cls}>
        <Download className="h-3.5 w-3.5" /> CSV
      </a>
      <a href={`/api/export/admissions?type=${type}&format=pdf`} className={cls}>
        <Download className="h-3.5 w-3.5" /> PDF
      </a>
    </div>
  );
}

export default async function AdmissionsPage() {
  await requireUser("ADMIN", "admissions");
  const all = await getData();
  const admissions = all.filter((e) => !e.service);
  const services = all.filter((e) => e.service);
  const count = (s: keyof typeof STATUS) => admissions.filter((e) => e.status === s).length;

  return (
    <div>
      <PageHeader
        title="Admissions"
        action={<ImportPanel kind="admissions" />}
        subtitle={`${admissions.length} admission form${admissions.length === 1 ? "" : "s"} from the website`}
      />

      <div className="mb-5 grid grid-cols-2 xl:grid-cols-4">
        <StatCard label="New" value={count("NEW")} hint="Not contacted yet" tone="amber" />
        <StatCard label="Contacted" value={count("CONTACTED")} tone="blue" />
        <StatCard label="Admitted" value={count("ADMITTED")} tone="green" />
        <StatCard label="Closed" value={count("CLOSED")} tone="gray" />
      </div>

      <Card className="mb-5">
        <CardHeader
          title="Admission forms"
          subtitle="Students who applied on the website"
          action={<DownloadButtons type="admission" />}
        />
        <Table head={["Name", "Contact", "Program", "Message", "Received", "Status", "Actions"]} side={-1}>
          {rowsFor(admissions, "admission")}
        </Table>
      </Card>

      {services.length > 0 && (
        <Card>
          <CardHeader
            title="Service requests"
            subtitle="From the services page"
            action={<DownloadButtons type="service" />}
          />
          <Table head={["Name", "Contact", "Service", "Message", "Received", "Status", "Actions"]} side={-1}>
            {rowsFor(services, "service")}
          </Table>
        </Card>
      )}
    </div>
  );
}
