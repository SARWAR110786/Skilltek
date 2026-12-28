"use client";

import { useState } from "react";
import { Field, Select } from "@/components/ui";

export type BatchChoice = { id: string; courseId: string; label: string; full: boolean };

/** Course, then its batch when it has more than one running batch. A full batch cannot be chosen. */
export function CourseBatchSelect({ courses, batches, course: start = "", batch: startBatch = "", disabled }: { courses: { id: string; title: string }[]; batches: BatchChoice[]; course?: string; batch?: string; disabled?: boolean }) {
  const [course, setCourse] = useState(start);
  const own = batches.filter((b) => b.courseId === course);
  return (
    <>
      <Field label="Course" required>
        <Select name="courseId" value={course} onChange={(e) => setCourse(e.target.value)} required disabled={disabled}>
          <option value="">Select course</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </Select>
      </Field>
      {own.length > 1 && (
        <Field label="Batch" required hint="A full batch cannot be chosen">
          <Select key={course} name="batchId" defaultValue={own.some((b) => b.id === startBatch) ? startBatch : ""} required>
            <option value="" disabled>Select batch</option>
            {own.map((b) => <option key={b.id} value={b.id} disabled={b.full && b.id !== startBatch}>{b.label}{b.full ? ", full" : ""}</option>)}
          </Select>
        </Field>
      )}
    </>
  );
}
