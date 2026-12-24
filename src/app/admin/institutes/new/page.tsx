import { connection } from "next/server";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/guard";
import { rollYear } from "@/lib/roll-number";
import { NewInstituteForm } from "../forms";

export const instant = false;

export default async function Page() {
  await requireUser("ADMIN");
  await connection();
  return (
    <div>
      <PageHeader title="Add an institute" subtitle="It starts with a 14-day trial. Its data stays separate from SkillTek and from every other institute." />
      <Card className="max-w-4xl"><NewInstituteForm year={rollYear()} /></Card>
    </div>
  );
}
