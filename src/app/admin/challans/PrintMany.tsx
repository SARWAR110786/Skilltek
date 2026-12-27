"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import { Field, Select } from "@/components/ui";

type Slip = { month: string; label: string; courseId: string; unpaid: boolean };

export function PrintMany({ slips, courses, start }: { slips: Slip[]; courses: { id: string; title: string }[]; start: string }) {
  const months = [...new Map(slips.map((s) => [s.month, s.label]))].sort((a, b) => b[0].localeCompare(a[0]));
  const [month, setMonth] = useState(months.some(([k]) => k === start) ? start : months[0]?.[0] ?? ""), [course, setCourse] = useState(""), [unpaid, setUnpaid] = useState(true);
  const n = slips.filter((s) => s.month === month && (!course || s.courseId === course) && (!unpaid || s.unpaid)).length;
  if (!months.length) return <p className="py-6 text-slate-600">There are no challans yet. Issue challans first.</p>;
  return (
    <div className="space-y-5">
      <Field label="Fee month"><Select value={month} onChange={(e) => setMonth(e.target.value)}>{months.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
      <Field label="Class"><Select value={course} onChange={(e) => setCourse(e.target.value)}><option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></Field>
      <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={unpaid} onChange={(e) => setUnpaid(e.target.checked)} className="h-5 w-5 accent-brand-600" />Only unpaid challans</label>
      {n > 0
        ? <a href={`/api/challan/pdf?${new URLSearchParams({ month, ...(course ? { course } : {}), ...(unpaid ? { unpaid: "1" } : {}) })}`} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-600 px-6 font-semibold text-white transition-colors hover:bg-brand-700"><Printer className="h-5 w-5" />Print {n} {n === 1 ? "challan" : "challans"}</a>
        : <p role="status" className="text-slate-600">No challans for this choice.</p>}
      <p className="text-slate-500">One PDF opens. Each student has one page with 3 copies.</p>
    </div>
  );
}
