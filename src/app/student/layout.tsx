import { Suspense } from "react";
import { DashboardShell, type NavItem } from "@/components/dashboard-shell";
import { PortalLoading } from "@/components/page-loading";
import { requireUser } from "@/lib/guard";

const NAV: NavItem[] = [
  { href: "/student", label: "Overview", quick: true, icon: "dashboard" },
  { href: "/student/assignments", label: "Assignments", quick: true, icon: "assignments", group: "My work" },
  { href: "/student/quizzes", label: "Quizzes", quick: true, icon: "quiz" },
  { href: "/student/challans", label: "Fees", quick: true, icon: "challans", group: "My record" },
  { href: "/student/attendance", label: "Attendance", icon: "attendance" },
  { href: "/student/assessments", label: "Results", icon: "assessment" },
  { href: "/student/cards", label: "Cards", icon: "cards" },
  { href: "/student/notices", label: "Notices", icon: "notices" },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PortalLoading path="/student" />}><Portal>{children}</Portal></Suspense>;
}

async function Portal({ children }: { children: React.ReactNode }) {
  const user = await requireUser("STUDENT");
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      nav={NAV}
      roleLabel="Student"
    >
      {children}
    </DashboardShell>
  );
}
