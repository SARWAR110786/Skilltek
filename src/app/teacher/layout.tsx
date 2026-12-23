import { DashboardShell, type NavItem } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/guard";

const NAV: NavItem[] = [
  { href: "/teacher", label: "Overview", quick: true, icon: "dashboard" },
  { href: "/teacher/attendance", label: "Attendance", quick: true, icon: "attendance", group: "My classes" },
  { href: "/teacher/students", label: "Students", quick: true, icon: "students" },
  { href: "/teacher/courses", label: "Courses", icon: "courses" },
  { href: "/teacher/quizzes", label: "Quizzes", icon: "quiz", group: "Tests and work" },
  { href: "/teacher/assignments", label: "Assignments", quick: true, icon: "assignments" },
  { href: "/teacher/assessments", label: "Assessments", icon: "assessment" },
  { href: "/teacher/quiz-bank", label: "Quiz bank", icon: "quizbank" },
  { href: "/teacher/notices", label: "Notices", icon: "notices" },
];

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser("TEACHER");
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      nav={NAV}
      roleLabel="Teacher"
    >
      {children}
    </DashboardShell>
  );
}
