"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Select } from "@/components/ui";
import { cn } from "@/lib/utils";

// Kept here (not imported from lib/challan) so no server code ends up in the
// browser bundle.
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Yearly / Monthly switch + year (+ month) pickers; navigates on change. */
export function ReportFilter({
  view,
  year,
  month,
  years,
  basePath = "/admin/reports",
  showViewToggle = true,
  courses,
  course = "",
  student,
}: {
  view: "year" | "month";
  year: number;
  month: number;
  years: number[];
  basePath?: string;
  showViewToggle?: boolean;
  /** Optional course picker ("" = all courses). */
  courses?: { id: string; title: string }[];
  course?: string;
  /** The student whose report is open: it stays when only the month changes. */
  student?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(next: {
    view?: "year" | "month";
    year?: number;
    month?: number;
    course?: string;
  }) {
    const v = next.view ?? view;
    const qs = new URLSearchParams({
      year: String(next.year ?? year),
      month: String(next.month ?? month),
    });
    if (showViewToggle) qs.set("view", v);
    const c = next.course ?? course;
    if (courses && c) qs.set("course", c);
    if (student && next.course === undefined) { qs.set("student", student); qs.delete("course"); }
    startTransition(() => router.push(`${basePath}?${qs}`));
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", pending && "opacity-60")}>
      {courses && (
        <Select
          aria-label="Course"
          value={course}
          onChange={(e) => go({ course: e.target.value })}
          className="!w-auto"
        >
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
      )}
      {showViewToggle && (
      <div className="flex min-h-11 overflow-hidden rounded-lg border border-slate-400/70 bg-white">
        {(["month", "year"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => go({ view: v })}
            className={cn(
              "flex-1 cursor-pointer px-4 font-semibold transition-colors",
              view === v ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100",
            )}
          >
            {v === "month" ? "Monthly" : "Yearly"}
          </button>
        ))}
      </div>
      )}
      {(view === "month" || !showViewToggle) && (
        <Select
          aria-label="Month"
          value={String(month)}
          onChange={(e) => go({ month: Number(e.target.value) })}
          className="!w-auto"
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </Select>
      )}
      <Select
        aria-label="Year"
        value={String(year)}
        onChange={(e) => go({ year: Number(e.target.value) })}
        className="!w-auto"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </Select>
    </div>
  );
}
