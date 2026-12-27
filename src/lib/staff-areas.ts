/** The parts of the office portal that the owner can give to a staff login. Settings, Activity and Staff logins are never in this list. */
export const AREAS = [
  { key: "students", name: "Students", pages: ["/admin/students", "/admin/reports/students"] },
  { key: "admissions", name: "Admission forms", pages: ["/admin/enquiries"] },
  { key: "teachers", name: "Teachers", pages: ["/admin/teachers"] },
  { key: "courses", name: "Courses", pages: ["/admin/courses"] },
  { key: "attendance", name: "Attendance", pages: ["/admin/attendance", "/admin/reports/attendance"] },
  { key: "tests", name: "Quizzes, assignments and results", pages: ["/admin/quizzes", "/admin/assignments", "/admin/assessments", "/admin/performance", "/admin/reports/assignments", "/admin/reports/assessments", "/admin/reports/quizzes"] },
  { key: "fees", name: "Fee challans", pages: ["/admin/reports/outstanding", "/admin/challans"] },
  { key: "money", name: "Expenses, salaries, letters and finance report", pages: ["/admin/expenses", "/admin/salaries", "/admin/letters", "/admin/reports"] },
  { key: "cards", name: "Cards and certificates", pages: ["/admin/cards"] },
  { key: "notices", name: "Notices and student stories", pages: ["/admin/notices", "/admin/testimonials"] },
] as const;
export type AreaKey = (typeof AREAS)[number]["key"];

/** Usual jobs, so the owner does not have to think about every tick. */
export const JOBS: { name: string; areas: AreaKey[] }[] = [
  { name: "Accountant", areas: ["fees", "money"] },
  { name: "Front desk", areas: ["students", "admissions", "attendance", "fees"] },
  { name: "Coordinator", areas: ["students", "courses", "attendance", "tests", "notices"] },
];

/** The longest address wins: /admin/reports/attendance belongs to attendance, not to the finance report. */
export function areaOf(path: string): AreaKey | null {
  let best: { key: AreaKey; size: number } | null = null;
  for (const a of AREAS) for (const p of a.pages) if ((path === p || path.startsWith(`${p}/`)) && p.length > (best?.size ?? 0)) best = { key: a.key, size: p.length };
  return best?.key ?? null;
}
