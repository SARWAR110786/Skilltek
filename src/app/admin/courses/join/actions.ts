"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { courseJoined, courseJoinUndone, recorded } from "@/lib/activity";
import { getSession } from "@/lib/auth";
import { JoinError, joinCourses, joinPreview, undoJoin } from "@/lib/course-join";
import { requireUser } from "@/lib/guard";
import { guard } from "@/lib/safe-action";

const PAGE = "/admin/courses/join";
const ids = (f: FormData) => f.getAll("join").map((v) => String(v).slice(0, 60)).filter(Boolean);

/** Only the owner joins courses or undoes a join. */
async function owner() {
  await requireUser("ADMIN", "courses");
  if ((await getSession())?.role !== "ADMIN") redirect(`${PAGE}?error=owner`);
}
function refresh() {
  for (const p of ["/admin/courses", PAGE, "/admin/students", "/admin/challans", "/admin/attendance", "/admin/reports", "/teacher", "/student"]) revalidatePath(p, "layout");
}
const back = (target: string, join: string[], message: string) =>
  `${PAGE}?${new URLSearchParams([["target", target], ...join.map((j) => ["join", j]), ["problem", message.slice(0, 400)]]).toString()}`;

async function join__impl(f: FormData) {
  await owner();
  const target = String(f.get("target") ?? "").slice(0, 60), join = ids(f);
  const preview = await joinPreview(target, join);
  if (!preview) redirect(`${PAGE}?error=choose`);
  // The office has to look at possible repeats first; nothing is merged by itself.
  if (preview.repeats.length && f.get("checked") !== "on") redirect(back(target, join, "Please look at the possible repeats and tick the box first."));
  try {
    await joinCourses(target, join);
  } catch (e) {
    if (e instanceof JoinError) redirect(back(target, join, e.message));
    throw e;
  }
  refresh();
  redirect(`/admin/courses/${encodeURIComponent(target)}?joined=1`);
}

async function undo__impl(f: FormData) {
  await owner();
  try {
    await undoJoin(String(f.get("batch") ?? "").slice(0, 60));
  } catch (e) {
    if (e instanceof JoinError) redirect(`${PAGE}?problem=${encodeURIComponent(e.message)}`);
    throw e;
  }
  refresh();
  redirect(`${PAGE}?undone=1`);
}

// Friendly errors instead of the crash page (see lib/safe-action.ts).
export async function joinCoursesAction(...args: Parameters<typeof join__impl>) {
  return guard(() => recorded(courseJoined, args[0], () => join__impl(...args)));
}
export async function undoJoinAction(...args: Parameters<typeof undo__impl>) {
  return guard(() => recorded(courseJoinUndone, args[0], () => undo__impl(...args)));
}
