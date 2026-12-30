import { OPEN_COURSE } from "@/lib/batches";
import type { ReactNode } from "react";
import { ReportFilter } from "@/components/report-filter";
import { ReportTabs } from "@/components/report-tabs";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { HeaderActions, PageHeader } from "@/components/ui";
import { MONTHS } from "@/lib/challan";
import { financeYears, readMonth, readYear } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { dateInputValue } from "@/lib/utils";
import { reportClasses } from "@/lib/reports";

export type Search = Partial<Record<"year" | "month" | "course" | "student", string>>;

/** The month and the class from the address. Without a month it is this month. */
export async function choice(sp: Search) {
  const today = dateInputValue(), year = readYear(sp.year), month = readMonth(sp.month) ?? (year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12);
  const all = await prisma.course.findMany({ where: OPEN_COURSE, select: { id: true, title: true, batches: { select: { id: true, name: true }, orderBy: { createdAt: "asc" } } }, orderBy: { title: "asc" } });
  // A course with more than one batch can be shown whole or one batch at a time (?course= a batch id).
  const courses = await reportClasses();
  const own = all.find((c) => c.batches.length > 1 && c.batches.some((b) => b.id === sp.course)), batch = own?.batches.find((b) => b.id === sp.course);
  const course = own ?? all.find((c) => c.id === sp.course), pick = batch?.id ?? course?.id ?? "";
  return {
    year, month, label: `${MONTHS[month - 1]} ${year}`, courses, course: course?.id ?? "", batch: batch?.id ?? "", pick,
    courseTitle: batch ? `${course!.title}, ${batch.name}` : (course?.title ?? "All courses"),
    query: new URLSearchParams({ year: String(year), month: String(month), ...(pick ? { course: pick } : {}) }).toString(),
  };
}
export type Choice = Awaited<ReturnType<typeof choice>>;

export function ReportHead({ path, title, subtitle, c, student, children }: { path: string; title: string; subtitle: string; c: Choice; student?: string; children?: ReactNode }) {
  return (
    <>
      <ReportTabs path={path} />
      <PageHeader title={title} subtitle={subtitle} action={children ? <HeaderActions>{children}</HeaderActions> : undefined} />
      <div className="page-filters"><ReportFilter view="month" showViewToggle={false} basePath={path} year={c.year} month={c.month} years={financeYears(c.year)} courses={c.courses} course={c.pick} student={student} /></div>
    </>
  );
}
export const Files = ({ kind, query }: { kind: string; query: string }) => <><a href={`/api/export/report/${kind}?${query}&format=pdf`} className="btn-row"><FileDown className="h-4 w-4" aria-hidden="true" /> Download PDF</a><a href={`/api/export/report/${kind}?${query}&format=csv`} className="btn-row"><FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> Download Excel</a></>;
export const Empty = ({ cols, children }: { cols: number; children: ReactNode }) => <tr><td colSpan={cols} className="px-4 py-12 text-center text-slate-600">{children}</td></tr>;
export const cell = "px-4 py-3";
