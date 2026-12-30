/* eslint-disable @next/next/no-img-element */
import { requireUser } from "@/lib/guard";
import { AskButton } from "@/components/ask";
import { AddPanel } from "@/components/add-panel";
import { connection } from "next/server";
import { ExternalLink, Eye, EyeOff, Star, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  HeaderActions,
  PageHeader,
  Table,
} from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { ytThumb, ytWatch } from "@/lib/youtube";
import { createTestimonial, deleteTestimonial, setFeatured, setPublished } from "./actions";

async function getData() {
  await connection();
  return prisma.testimonial.findMany({
    orderBy: [{ published: "desc" }, { featured: "desc" }, { createdAt: "desc" }],
  });
}

const ERRORS: Record<string, string> = {
  name: "Please write the student's name.",
  link: "That doesn't look like a YouTube link. Paste the link from YouTube's Share button.",
  empty: "Add a YouTube video link or a written review (or both).",
  long: "Name up to 80 characters, course/role up to 120, review up to 1,000.",
};

export default async function TestimonialsAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireUser("ADMIN", "notices");
  const items = await getData();
  const sp = await searchParams;
  const live = items.filter((t) => t.published).length;

  return (
    <div>
      <PageHeader
        title="Student stories"
        subtitle={`Student video reviews shown on the website, ${live} live, ${items.length - live} hidden`}
        action={
          <HeaderActions
            primary={
            <AddPanel title="Add a story" label="Add story" id="add" notice={sp.error && ERRORS[sp.error] && <Alert tone="error">{ERRORS[sp.error]}</Alert>} open={Boolean(sp.error)}>
        <div className="px-5 pt-4 text-base text-slate-500">
          1. Upload the student&apos;s video to the SkillTek YouTube channel (Public or Unlisted).
          &nbsp;2. Copy the link from YouTube&apos;s <b>Share</b> button and paste it below.
          &nbsp;3. Publish. Only add students who agreed to be shown.
        </div>
        <form action={createTestimonial} className="grid gap-4 sm:grid-cols-2">
          <Field label="Student name">
            <Input name="name" required maxLength={80} placeholder="e.g. Ali Raza" />
          </Field>
          <Field label="Course / role (optional)">
            <Input name="role" maxLength={120} placeholder="e.g. CIT Student, now Freelancer" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="YouTube video link">
              <Input
                name="youtube"
                placeholder="https://youtu.be/… or https://youtube.com/shorts/…"
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Written review (optional, shown under the video)">
              <textarea
                name="quote"
                rows={3}
                maxLength={1000}
                placeholder="What the student says about SkillTek…"
                className="w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-200"
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-6 text-base text-slate-600">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="publish" defaultChecked className="h-4 w-4 rounded" /> Publish now
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="featured" className="h-4 w-4 rounded" /> Featured (shown first and on the home page)
            </label>
          </div>
          <div className="form-end"><AskButton ask="Save this story?" yes="Yes, save" review>Save story</AskButton></div>
        </form>
      </AddPanel>
            }
          >
            <a href="/testimonials" target="_blank" className="btn-row">
              View on website <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </HeaderActions>
        }
      />

      {sp.error && ERRORS[sp.error] && <Alert tone="error">{ERRORS[sp.error]}</Alert>}
      {sp.created === "published" && <Alert tone="success">Story published. It now shows on the website.</Alert>}
      {sp.created === "draft" && <Alert tone="success">Story saved as hidden. Click the eye icon to publish it.</Alert>}
      {sp.published && <Alert tone="success">Published on the website.</Alert>}
      {sp.hidden && <Alert tone="success">Hidden from the website.</Alert>}
      {sp.deleted && <Alert tone="success">Story deleted.</Alert>}

      <Card>
        <CardHeader title="All stories" />
        <Table head={["Video", "Student", "Status", "Added", "Actions"]}>
          {items.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                {t.youtubeId ? (
                  <a href={ytWatch(t.youtubeId)} target="_blank" rel="noopener">
                    <img src={ytThumb(t.youtubeId)} alt="" className="h-14 w-24 rounded object-cover" />
                  </a>
                ) : (
                  <span className="text-sm text-slate-500">Text only</span>
                )}
              </td>
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{t.name}</p>
                {t.role && <p className="text-sm text-slate-500">{t.role}</p>}
                {t.quote && <p className="line-clamp-1 max-w-md text-sm text-slate-500">{t.quote}</p>}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  {t.published ? <Badge tone="green">Live</Badge> : <Badge tone="gray">Hidden</Badge>}
                  {t.featured && <Badge tone="amber">Featured</Badge>}
                </div>
              </td>
              <td className="px-4 py-3 text-sm text-slate-500">{formatDateTime(t.createdAt)}</td>
              <td className="px-4 py-3">
                <div className="row-actions">
                  <form action={setPublished}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="published" value={t.published ? "0" : "1"} />
                    <AskButton ask={t.published ? "Hide this story from website?" : "Publish this story on website?"} yes="Yes" variant="secondary" size="sm" aria-label={`${t.published ? "Hide" : "Publish"} the story of ${t.name}`}>
                      {t.published ? <><EyeOff className="h-4 w-4" aria-hidden="true" /> Hide</> : <><Eye className="h-4 w-4" aria-hidden="true" /> Publish</>}
                    </AskButton>
                  </form>
                  <MoreMenu compact title={`More for the story of ${t.name}`}>
                    <form action={setFeatured}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="featured" value={t.featured ? "0" : "1"} />
                      <AskButton ask={t.featured ? "Stop featuring this story?" : "Show this story first and on the home page?"} yes="Yes" variant="secondary" size="sm">
                        <Star aria-hidden="true" /> {t.featured ? "Remove from featured" : "Make featured"}
                      </AskButton>
                    </form>
                    <hr />
                    <ConfirmDelete
                      action={deleteTestimonial}
                      triggerClassName="danger"
                      message={`Delete ${t.name}'s story? (The YouTube video itself is not deleted.)`}
                      fields={<input type="hidden" name="id" value={t.id} />}
                    >
                      <Trash2 aria-hidden="true" /> Delete story
                    </ConfirmDelete>
                  </MoreMenu>
                </div>
              </td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-10 text-center text-base text-slate-500">No stories yet. Press Add story to begin.</td></tr>
          )}
        </Table>
      </Card>
    </div>
  );
}
