import { DashboardShell, type NavItem } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/guard";

const NAV: NavItem[] = [
  { href: "/student", label: "Overview", quick: true, icon: "dashboard" },
  { href: "/student/assignments", label: "Assignments", quick: true, icon: "assignments", group: "My work" },
  { href: "/student/quizzes", label: "Quizzes", quick: true, icon: "quiz" },
  { href: "/student/challans", label: "Fees", quick: true, icon: "challans", group: "My record" },
  { href: "/student/attendance", label: "Attendance", icon: "attendance" },
  { href: "/student/assessments", label: "Results", icon: "assessment" },
  { href: "/student/notices", label: "Notices", icon: "notices" },
];

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
