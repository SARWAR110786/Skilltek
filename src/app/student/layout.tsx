import { DashboardShell, type NavItem } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/guard";

const NAV: NavItem[] = [
  { href: "/student", label: "Overview", icon: "dashboard" },
  { href: "/student/assignments", label: "Assignments", icon: "assignments", group: "My work" },
  { href: "/student/quizzes", label: "Quizzes", icon: "quiz" },
  { href: "/student/challans", label: "Fees", icon: "challans", group: "My record" },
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
