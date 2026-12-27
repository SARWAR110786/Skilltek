import { Suspense } from "react";
import { DashboardShell, type NavItem } from "@/components/dashboard-shell";
import { PortalLoading } from "@/components/page-loading";
import { requireOffice } from "@/lib/guard";
import { areaOf } from "@/lib/staff-areas";

const NAV: NavItem[] = [
  { href: "/admin", label: "Overview", quick: true, icon: "dashboard" },
  { href: "/admin/institutes", label: "Institute access", icon: "institutes" },
  { href: "/admin/students", label: "Students", quick: true, icon: "students", group: "People" },
  { href: "/admin/teachers", label: "Teachers", icon: "teachers" },
  { href: "/admin/courses", label: "Courses", icon: "courses" },
  { href: "/admin/attendance", label: "Attendance", quick: true, icon: "attendance", group: "Teaching" },
  { href: "/admin/quizzes", label: "Quizzes", icon: "quiz" },
  { href: "/admin/assignments", label: "Assignments", icon: "assignments" },
  { href: "/admin/assessments", label: "Assessments", icon: "assessment" },
  { href: "/admin/performance", label: "Performance", icon: "performance" },
  {
    href: "/admin/challans",
    label: "HR/Finance", quick: true,
    icon: "finance",
    group: "Office",
    match: ["/admin/challans", "/admin/expenses", "/admin/salaries", "/admin/letters"],
  },
  { href: "/admin/reports", label: "Reports", icon: "reports", match: ["/admin/reports", "/admin/reports/students", "/admin/reports/attendance", "/admin/reports/assignments"] },
  { href: "/admin/cards", label: "Cards", icon: "cards" },
  { href: "/admin/notices", label: "Notices", icon: "notices" },
  { href: "/admin/testimonials", label: "Student stories", icon: "stories" },
  { href: "/admin/enquiries", label: "Admissions", icon: "enquiries" },
  { href: "/admin/staff", label: "Staff logins", icon: "staff" },
  { href: "/admin/activity", label: "Activity", icon: "activity" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PortalLoading path="/admin" />}><Portal>{children}</Portal></Suspense>;
}

/** The menu of a staff login: only its own pages, with the headings and the four links of a phone kept in order. */
function menuFor(areas: string[]): NavItem[] {
  let group: string | undefined;
  const out: NavItem[] = [{ ...NAV[0], label: "Home" }];
  for (const item of NAV.slice(1)) {
    if (item.group) group = item.group;
    const href = [item.href, ...(item.match ?? [])].find((h) => { const a = areaOf(h); return a !== null && areas.includes(a); });
    if (!href) continue;
    out.push({ ...item, href, group });
    group = undefined;
  }
  out.push({ href: "/admin/password", label: "My password", icon: "password", group: "My login" });
  return out.map((item, n) => ({ ...item, quick: n < 4 }));
}

async function Portal({ children }: { children: React.ReactNode }) {
  const user = await requireOffice(), staff = user.role === "STAFF", areas = user.areas ?? [];
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      nav={staff ? menuFor(areas) : NAV}
      roleLabel={staff ? "Staff" : "Administrator"}
      access={staff ? { areas, mayDelete: user.mayDelete === true } : undefined}
    >
      {children}
    </DashboardShell>
  );
}
