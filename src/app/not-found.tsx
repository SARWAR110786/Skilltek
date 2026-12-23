import Link from "next/link";
import { ProblemPage, problemButton } from "@/components/problem-page";

export default function NotFound() {
  return <ProblemPage title="This page is not here" text="The address may be wrong, or the page has moved." action={<Link href="/courses" className={problemButton}>See courses</Link>} />;
}
