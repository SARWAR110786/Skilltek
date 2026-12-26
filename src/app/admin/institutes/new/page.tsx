import { connection } from "next/server";
import { Alert, Card, PageHeader } from "@/components/ui";
import { academyDost, type Plan } from "@/lib/academy-dost";
import { requireUser } from "@/lib/guard";
import { rollYear } from "@/lib/roll-number";
import { NewInstituteForm } from "../forms";

export const instant = false;

export default async function Page() {
  await requireUser("ADMIN");
  await connection();
  const { plans = [], error } = await academyDost<{ plans: Plan[] }>("list");
  if (error) return <Alert tone="error">{error}</Alert>;
  return (
    <div>
      <PageHeader title="Add an institute" subtitle="It starts with one free month. After that it works when you save a payment. Its data stays separate from SkillTek and from every other institute." />
      <Card className="max-w-4xl"><NewInstituteForm year={rollYear()} plans={plans} /></Card>
    </div>
  );
}
