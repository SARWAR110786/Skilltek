import { CardTabs } from "@/components/card-tabs";
import { ReportTabs } from "@/components/report-tabs";
import { FinanceTabs } from "@/components/finance-tabs";
import { Card, PageHeader } from "@/components/ui";

function Skeleton({ className }: { className: string }) {
  return <div className={`rounded bg-slate-200 motion-safe:animate-pulse ${className}`} aria-hidden="true" />;
}

type Shape = "table" | "form" | "cards" | "overview" | "detail";
type Tab = Parameters<typeof FinanceTabs>[0]["active"];
/** Every page of the portals: its name and what it looks like, so the loading page has the same shape. */
const PAGES: Record<string, [title: string, shape: Shape, tab?: Tab]> = {
  "/admin": ["Overview", "overview"],
  "/admin/institutes": ["Institute access", "table"],
  "/admin/students": ["Students", "table"],
  "/admin/teachers": ["Teachers", "table"],
  "/admin/courses": ["Courses", "table"],
  "/admin/attendance": ["Attendance", "form"],
  "/admin/quizzes": ["Quizzes", "table"],
  "/admin/assignments": ["Assignments", "table"],
  "/admin/assessments": ["Assessments", "table"],
  "/admin/performance": ["Student performance", "table"],
  "/admin/challans": ["Fee challans", "table", "challans"],
  "/admin/expenses": ["Expenses", "table", "expenses"],
  "/admin/salaries": ["Salaries", "table", "salaries"],
  "/admin/salaries/people": ["People and pay", "table", "people"],
  "/admin/letters": ["Employee letters", "table", "letters"],
  "/admin/reports": ["Monthly finance report", "overview"],
  "/admin/reports/outstanding": ["Outstanding fees", "table"],
  "/admin/reports/students": ["Student reports", "table"],
  "/admin/reports/attendance": ["Attendance report", "table"],
  "/admin/reports/assignments": ["Assignments report", "table"],
  "/admin/reports/assessments": ["Assessments report", "table"],
  "/admin/reports/quizzes": ["Quizzes report", "table"],
  "/admin/cards": ["Cards", "form"],
  "/admin/cards/certificates": ["Certificates", "form"],
  "/admin/cards/issued": ["Issued", "table"],
  "/admin/cards/photos": ["Student photos", "table"],
  "/admin/staff": ["Staff logins", "table"],
  "/admin/password": ["My password", "form"],
  "/admin/notices": ["Notices", "table"],
  "/admin/testimonials": ["Student stories", "table"],
  "/admin/enquiries": ["Admissions", "table"],
  "/admin/activity": ["Activity", "table"],
  "/admin/settings": ["Settings", "form"],
  "/teacher": ["", "overview"],
  "/teacher/attendance": ["Attendance", "form"],
  "/teacher/students": ["Students", "table"],
  "/teacher/courses": ["Courses", "table"],
  "/teacher/quizzes": ["Quizzes", "table"],
  "/teacher/assignments": ["Assignments", "table"],
  "/teacher/assessments": ["Assessments", "table"],
  "/teacher/quiz-bank": ["Quiz bank", "table"],
  "/teacher/salary": ["My salary", "table"],
  "/teacher/notices": ["Notices", "cards"],
  "/student": ["", "overview"],
  "/student/assignments": ["Assignments", "cards"],
  "/student/quizzes": ["Quizzes", "cards"],
  "/student/challans": ["Fees", "table"],
  "/student/attendance": ["Attendance", "table"],
  "/student/assessments": ["Results", "table"],
  "/student/cards": ["Cards and certificates", "cards"],
  "/student/notices": ["Notices", "cards"],
};

const times = (n: number) => Array.from({ length: n }, (_, i) => i);

function Rows({ n = 6 }: { n?: number }) {
  return (
    <Card>
      <div className="px-5 pb-4 pt-5"><Skeleton className="h-5 w-40" /></div>
      <div className="hidden bg-slate-50 px-5 py-3.5 sm:flex sm:gap-6">{times(4).map((i) => <Skeleton key={i} className="h-4 flex-1" />)}</div>
      <div className="divide-y divide-slate-200">
        {times(n).map((i) => (
          <div key={i} className="flex items-center gap-6 px-5 py-4">
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-3 w-1/2" /></div>
            <Skeleton className="h-4 flex-1 max-sm:hidden" /><Skeleton className="h-4 flex-1 max-sm:hidden" />
            <div className="flex sm:flex-1"><Skeleton className="h-9 w-20" /></div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Body({ shape }: { shape: Shape }) {
  if (shape === "form")
    return (
      <Card className="space-y-5 p-5">
        <div className="grid gap-5 sm:grid-cols-2">{times(6).map((i) => <div key={i}><Skeleton className="h-4 w-28" /><Skeleton className="mt-2 h-11 w-full" /></div>)}</div>
        <Skeleton className="h-11 w-36" />
      </Card>
    );
  if (shape === "cards")
    return <div className="space-y-4">{times(4).map((i) => <Card key={i} className="space-y-3 p-5"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></Card>)}</div>;
  if (shape === "detail")
    return <div className="space-y-4"><Card className="space-y-3 p-5"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></Card><Rows n={4} /></div>;
  if (shape === "overview")
    return (
      <div className="space-y-4">
        <Card className="grid grid-cols-2 gap-5 p-5 lg:grid-cols-4">{times(4).map((i) => <div key={i}><Skeleton className="h-4 w-24" /><Skeleton className="mt-3 h-7 w-28" /><Skeleton className="mt-2 h-3 w-20" /></div>)}</Card>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2"><Skeleton className="h-5 w-40" /><div className="mt-6 flex h-48 items-end gap-4">{["h-2/3", "h-1/2", "h-5/6", "h-3/5", "h-full", "h-3/4"].map((h) => <Skeleton key={h} className={`flex-1 ${h}`} />)}</div></Card>
          <Card className="space-y-5 p-5"><Skeleton className="h-5 w-32" />{times(4).map((i) => <Skeleton key={i} className="h-4 w-full" />)}</Card>
        </div>
      </div>
    );
  return <Rows />;
}

/** The loading page of a portal page. A page with an id in its address is not in the list: it gets the shape of one item. */
export function PageLoading({ path }: { path: string }) {
  const [title, shape, tab] = PAGES[path] ?? ["", "detail"];
  return (
    <div aria-busy="true" data-loading={path}>
      <p role="status" className="sr-only">Loading</p>
      {tab && <FinanceTabs active={tab} />}
      {path.startsWith("/admin/reports") && <ReportTabs path={path} />}
      {path.startsWith("/admin/cards") && <CardTabs path={path} />}
      {title ? <PageHeader title={title} action={shape === "table" ? <Skeleton className="h-11 w-32" /> : undefined} /> : <div className="mb-5"><Skeleton className="h-9 w-56" /><Skeleton className="mt-2 h-4 w-72 max-w-full" /></div>}
      <Body shape={shape} />
    </div>
  );
}

/** Shown while the whole portal loads: when it is opened or refreshed. */
export function PortalLoading({ path }: { path: string }) {
  return (
    <div className="portal flex min-h-screen">
      <div className="side hidden w-62 shrink-0 lg:block" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="h-14 bg-slate-950 lg:hidden" />
        <div className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-5 sm:px-6 lg:px-8 lg:pt-7" aria-busy="true" data-loading="portal">
          <p role="status" className="sr-only">Loading</p>
          <div className="mb-5"><Skeleton className="h-9 w-56" /></div>
          <Body shape={path === "/student" ? "cards" : "table"} />
        </div>
      </div>
    </div>
  );
}
