import type { Search } from "../parts";
import { WorkPage } from "../work-page";

export default async function ReportPage({ searchParams }: { searchParams: Promise<Search> }) {
  return <WorkPage kind="quizzes" sp={await searchParams} />;
}
