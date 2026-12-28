import type { Scope } from "@/lib/batches";

type ScopeBatch = { id: string; courseId: string; title: string; completed: boolean; course: { title: string } };
type Current = { batchId: string | null; courseId: string; courseTitle: string } | null | undefined;

/**
 * The class a quiz, assignment or assessment is for: one batch ("<batchId>"), or all batches of a
 * course ("all:<courseId>"). New work is for one of the teacher's running batches. Old work made for
 * the whole course keeps "all batches".
 */
export function classOptions(batches: ScopeBatch[], current?: Current) {
  const options = batches.filter((b) => !b.completed || b.id === current?.batchId).map((b) => ({ value: b.id, label: b.title }));
  if (current && current.batchId === null) options.unshift({ value: `all:${current.courseId}`, label: `${current.courseTitle}, all batches` });
  return options;
}

export function classValue(item: { batchId: string | null; courseId: string }) {
  return item.batchId ?? `all:${item.courseId}`;
}

/** Reads the chosen class on the server. Returns null if this teacher may not use it. */
export function readClass(value: string, scope: Scope & { batches: ScopeBatch[] }, current?: Current): { courseId: string; batchId: string | null } | null {
  if (value.startsWith("all:")) {
    const courseId = value.slice(4);
    return current && current.batchId === null && current.courseId === courseId ? { courseId, batchId: null } : null;
  }
  const b = scope.batches.find((x) => x.id === value);
  if (!b || (b.completed && b.id !== current?.batchId)) return null;
  return { courseId: b.courseId, batchId: b.id };
}

/** "CIT, Evening" or "CIT, all batches" for lists. */
export function classLabel(item: { batch: { name: string } | null; course: { title: string; _count?: { batches: number } } }) {
  if (!item.batch) return `${item.course.title}${item.course._count && item.course._count.batches > 1 ? ", all batches" : ""}`;
  return item.course._count && item.course._count.batches <= 1 ? item.course.title : `${item.course.title}, ${item.batch.name}`;
}
