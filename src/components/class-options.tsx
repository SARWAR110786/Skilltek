/**
 * The options of a class select. A course with one batch is one line ("CIT");
 * a course with more batches is a group with its batches under it, running ones first.
 * The values are the batch ids, as before.
 */
export type ClassChoice = { id: string; courseId: string; courseTitle: string; name: string; completed: boolean; title: string };

export function ClassOptions({ classes, running = false }: { classes: ClassChoice[]; running?: boolean }) {
  const list = running ? classes.filter((c) => !c.completed) : classes;
  const groups = new Map<string, ClassChoice[]>();
  for (const c of list) groups.set(c.courseId, [...(groups.get(c.courseId) ?? []), c]);
  return (
    <>
      {[...groups.values()].map((g) => g.length === 1
        ? <option key={g[0].id} value={g[0].id}>{g[0].title}</option>
        : (
          <optgroup key={g[0].courseId} label={g[0].courseTitle}>
            {[...g].sort((a, b) => Number(a.completed) - Number(b.completed)).map((c) => <option key={c.id} value={c.id}>{c.name}{c.completed ? " (completed)" : ""}</option>)}
          </optgroup>
        ))}
    </>
  );
}
