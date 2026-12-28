"use client";

import { useMemo, useState } from "react";
import { Input, Select } from "@/components/ui";
import { cn } from "@/lib/utils";

export type PickerStudent = {
  id: string;
  name: string;
  admissionNo: string;
  /** The classes (batches) the student is in now; empty for a student with no course */
  classIds: string[];
  /** Own monthly fee per class, if one is set for this student */
  fees?: Record<string, number>;
};

/** A batch to bill: "CIT" or "CIT, Evening". fee is the batch fee, if set. */
export type PickerCourse = { id: string; title: string; fee?: number | null };

const NO_COURSE = "__none__";

/**
 * Step 1: pick a class (a course, or one batch of it). Step 2: tick the enrolled students (or "Select all").
 * Every ticked student is submitted as a hidden `studentIds` field, so one
 * submit creates a challan for each of them.
 */
export function ChallanStudentPicker({
  students,
  courses,
}: {
  students: PickerStudent[];
  courses: PickerCourse[];
}) {
  const [courseId, setCourseId] = useState("");
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of students) {
      for (const k of s.classIds.length ? s.classIds : [NO_COURSE]) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [students]);

  const inCourse = useMemo(
    () =>
      courseId
        ? students.filter((s) => (s.classIds.length ? s.classIds : [NO_COURSE]).includes(courseId))
        : [],
    [students, courseId],
  );

  const q = search.trim().toLowerCase();
  const visible = q
    ? inCourse.filter(
        (s) => s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q),
      )
    : inCourse;

  const allVisibleChecked = visible.length > 0 && visible.every((s) => checked.has(s.id));

  function chooseCourse(id: string) {
    setCourseId(id);
    setSearch("");
    // Select every enrolled student by default; untick the ones to skip.
    setChecked(
      new Set(students.filter((s) => (s.classIds.length ? s.classIds : [NO_COURSE]).includes(id)).map((s) => s.id)),
    );
  }

  function toggle(id: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setChecked((prev) => {
      const next = new Set(prev);
      for (const s of visible) {
        if (allVisibleChecked) next.delete(s.id);
        else next.add(s.id);
      }
      return next;
    });
  }

  const hasNoCourse = (counts.get(NO_COURSE) ?? 0) > 0;
  const chosenFee = courses.find((c) => c.id === courseId)?.fee ?? null;

  return (
    <div className="space-y-3">
      <Select aria-label="Class" value={courseId} onChange={(e) => chooseCourse(e.target.value)} required>
        <option value="">Select class</option>
        {courses
          .filter((c) => counts.get(c.id))
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.title} ({counts.get(c.id)} student{counts.get(c.id) === 1 ? "" : "s"})
            </option>
          ))}
        {hasNoCourse && (
          <option value={NO_COURSE}>No course assigned ({counts.get(NO_COURSE)})</option>
        )}
      </Select>

      {courseId && (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2">
            <label className="flex cursor-pointer items-center gap-2 text-base font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                checked={allVisibleChecked}
                onChange={toggleAll}
                disabled={visible.length === 0}
              />
              Select all{q ? " (shown)" : ""}
            </label>
            <span className="text-sm text-slate-500">
              {checked.size} of {inCourse.length} selected
            </span>
            <div className="ml-auto w-full sm:w-56">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or roll no"
                className="py-1.5 text-sm"
              />
            </div>
          </div>
          <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {visible.map((s) => (
              <li key={s.id}>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-3 px-3 py-2 text-base hover:bg-slate-50",
                    checked.has(s.id) && "bg-brand-50/50",
                  )}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand-600"
                    checked={checked.has(s.id)}
                    onChange={() => toggle(s.id)}
                  />
                  <span className="font-medium text-slate-800">{s.name}</span>
                  <span className="text-sm text-slate-500">{s.admissionNo}</span>
                  {s.fees?.[courseId] != null && <span className="ml-auto text-sm text-slate-600">Own fee Rs {s.fees[courseId].toLocaleString("en-PK")}</span>}
                </label>
              </li>
            ))}
            {visible.length === 0 && (
              <li className="px-3 py-6 text-center text-base text-slate-500">
                No students match your search.
              </li>
            )}
          </ul>
        </div>
      )}

      {Array.from(checked).map((id) => (
        <input key={id} type="hidden" name="studentIds" value={id} />
      ))}
      <input type="hidden" name="batchId" value={courseId && courseId !== NO_COURSE ? courseId : ""} />
      {courseId && courseId !== NO_COURSE && (chosenFee != null || inCourse.some((s) => s.fees?.[courseId] != null)) && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3">
          <input type="checkbox" name="useBatchFee" value="yes" defaultChecked className="h-5 w-5 accent-brand-600" />
          <span>Monthly Fee from the batch{chosenFee != null ? `, Rs ${chosenFee.toLocaleString("en-PK")}` : ""}. A student with an own fee pays that.</span>
        </label>
      )}
      {courseId && checked.size === 0 && (
        <p className="text-sm text-rose-600">Tick at least one student.</p>
      )}
    </div>
  );
}
