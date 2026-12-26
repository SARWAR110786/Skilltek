import { Suspense } from "react";
import { DashboardShell, type NavItem } from "@/components/dashboard-shell";
import { PortalLoading } from "@/components/page-loading";
import { requireUser } from "@/lib/guard";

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
    match: ["/admin/challans", "/admin/expenses", "/admin/salaries", "/admin/letters", "/admin/reports"],
  },
  { href: "/admin/cards", label: "Cards", icon: "cards" },
  { href: "/admin/notices", label: "Notices", icon: "notices" },
  { href: "/admin/testimonials", label: "Student stories", icon: "stories" },
  { href: "/admin/enquiries", label: "Admissions", icon: "enquiries" },
  { href: "/admin/activity", label: "Activity", icon: "activity" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PortalLoading path="/admin" />}><Portal>{children}</Portal></Suspense>;
}

async function Portal({ children }: { children: React.ReactNode }) {
  const user = await requireUser("ADMIN");
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      nav={NAV}
      roleLabel="Administrator"
    >
      {children}
    </DashboardShell>
  );
}
