import type { ReactNode } from "react";
import { ReportFilter } from "@/components/report-filter";
import { ReportTabs } from "@/components/report-tabs";
import { PageHeader } from "@/components/ui";
import { MONTHS } from "@/lib/challan";
import { financeYears, readMonth, readYear } from "@/lib/finance";
import { prisma } from "@/lib/prisma";
import { dateInputValue } from "@/lib/utils";

export type Search = Partial<Record<"year" | "month" | "course" | "student", string>>;

/** The month and the class from the address. Without a month it is this month. */
export async function choice(sp: Search) {
  const today = dateInputValue(), year = readYear(sp.year), month = readMonth(sp.month) ?? (year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12);
  const courses = await prisma.course.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } }), course = courses.find((c) => c.id === sp.course);
  return { year, month, label: `${MONTHS[month - 1]} ${year}`, courses, course: course?.id ?? "", courseTitle: course?.title ?? "All courses", query: new URLSearchParams({ year: String(year), month: String(month), ...(course ? { course: course.id } : {}) }).toString() };
}
export type Choice = Awaited<ReturnType<typeof choice>>;

export function ReportHead({ path, title, subtitle, c, student, children }: { path: string; title: string; subtitle: string; c: Choice; student?: string; children?: ReactNode }) {
  return (
    <>
      <ReportTabs path={path} />
      <PageHeader title={title} subtitle={subtitle} action={<div className="flex flex-wrap items-center gap-2"><ReportFilter view="month" showViewToggle={false} basePath={path} year={c.year} month={c.month} years={financeYears(c.year)} courses={c.courses} course={c.course} student={student} />{children}</div>} />
    </>
  );
}
export const Files = ({ kind, query }: { kind: string; query: string }) => <><a href={`/api/export/report/${kind}?${query}&format=pdf`} className="btn-row min-h-11">PDF</a><a href={`/api/export/report/${kind}?${query}&format=csv`} className="btn-row min-h-11">Excel</a></>;
export const Empty = ({ cols, children }: { cols: number; children: ReactNode }) => <tr><td colSpan={cols} className="px-4 py-12 text-center text-slate-600">{children}</td></tr>;
export const cell = "px-4 py-3";
