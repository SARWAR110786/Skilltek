import { requireUser } from "@/lib/guard";
import { AskButton } from "@/components/ask";
import { connection } from "next/server";
import { AddPanel } from "@/components/add-panel";
import { Pin, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
} from "@/components/ui";

import { formatDateTime } from "@/lib/utils";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { createNotice, deleteNotice } from "./actions";
import { classList } from "@/lib/batches";
import { ClassOptions } from "@/components/class-options";

const AUDIENCE = { ALL: "Everyone", STUDENTS: "Students", TEACHERS: "Teachers" } as const;

async function getData() {
  await connection();
  const [notices, classes] = await Promise.all([
    prisma.notice.findMany({
      orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
      include: { createdBy: true, batch: { select: { name: true, course: { select: { title: true } } } } },
    }),
    classList(),
  ]);
  return { notices, classes: classes.filter((c) => !c.completed) };
}

export default async function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string; deleted?: string }>;
}) {
  await requireUser("ADMIN", "notices");
  const { notices, classes } = await getData();
  const sp = await searchParams;

  return (
    <div>
      <PageHeader title="Notices" subtitle="Announcements for students and teachers" 
        action={
          <AddPanel title="Write a notice" label="Write notice" id="add" notice={sp.error && <Alert tone="error">{sp.error === "long" ? "The title can be up to 150 characters and the message up to 5,000." : "Please write a title and a message."}</Alert>} open={Boolean(sp.error)}>
        <form action={createNotice} className="grid gap-4 sm:grid-cols-2">
          <Field label="Title"><Input name="title" required maxLength={150} /></Field>
          <Field label="Audience">
            <Select name="target" defaultValue="ALL">
              <option value="ALL">Everyone (students &amp; teachers)</option>
              <option value="STUDENTS">All students</option>
              <option value="TEACHERS">All teachers</option>
            </Select>
          </Field>
          <Field label="Batch" hint="Pick one batch to send it only to its students and its teacher">
            <Select name="batchId" defaultValue="">
              <option value="">All batches</option>
              <ClassOptions classes={classes} running />
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Message">
              <textarea
                name="message"
                rows={5}
                required
                maxLength={5000}
                placeholder="Write the notice details..."
                className="w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-200"
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 self-end text-base text-slate-600">
            <input type="checkbox" name="pinned" className="h-4 w-4 rounded" /> Pin to top
          </label>
          <div className="form-end"><AskButton ask="Publish this notice?" yes="Yes, publish" review note="It shows in the portal at once.">Publish notice</AskButton></div>
        </form>
      </AddPanel>
        }
      />

      {sp.error === "required" && <Alert tone="error">Please write a title and a message.</Alert>}
      {sp.error === "long" && (
        <Alert tone="error">The title can be up to 150 characters and the message up to 5,000.</Alert>
      )}
      {sp.created === "1" && (
        <Alert tone="success">
          Notice published. It now shows in the selected portal(s).
        </Alert>
      )}
      {sp.deleted === "1" && <Alert tone="success">Notice deleted.</Alert>}

      <Card>
        <CardHeader title="Published notices" />
        <Table head={["Title", "Audience", "By", "Date", "Actions"]}>
          {notices.map((n) => (
            <tr key={n.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="flex items-center gap-1 font-medium text-slate-800">
                  {n.pinned && <Pin className="h-3 w-3 text-brand-500" />}
                  {n.title}
                </p>
                <p className="line-clamp-1 text-sm text-slate-500">{n.body}</p>
              </td>
              <td className="px-4 py-3">
                <Badge tone="brand">{AUDIENCE[n.target]}</Badge>
                {n.batch && <p className="mt-1 text-sm text-slate-500">{n.batch.course.title}, {n.batch.name}</p>}
              </td>
              <td className="px-4 py-3 text-slate-600">{n.createdBy?.name ?? "—"}</td>
              <td className="px-4 py-3 text-sm text-slate-500">{formatDateTime(n.createdAt)}</td>
              <td className="px-4 py-3">
                <MoreMenu compact title={`More for the notice ${n.title}`}>
                  <ConfirmDelete
                    action={deleteNotice}
                    triggerClassName="danger"
                    message={`Delete notice "${n.title}"?`}
                    fields={<input type="hidden" name="id" value={n.id} />}
                  >
                    <Trash2 aria-hidden="true" /> Delete notice
                  </ConfirmDelete>
                </MoreMenu>
              </td>
            </tr>
          ))}
          {notices.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">No notices yet.</td></tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
