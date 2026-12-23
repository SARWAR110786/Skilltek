import { courseWebsite } from "@/lib/course-sites";
import { formatDate } from "@/lib/utils";
import type { CourseRow } from "@/components/course-table";

type Row = { id: string; title: string; description: string | null; durationMonths: number; startDate: Date | null };
export const courseRows = (courses: Row[]): CourseRow[] =>
  courses.map((c) => ({ id: c.id, title: c.title, months: c.durationMonths, text: c.description ?? "", starts: c.startDate ? formatDate(c.startDate) : null, site: courseWebsite(c.title) }));
