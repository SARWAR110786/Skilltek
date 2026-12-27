import { connection } from "next/server";
import { Card, PageHeader } from "@/components/ui";
import { requireOffice } from "@/lib/guard";
import { ChangePasswordForm } from "../settings/ChangePasswordForm";

/** For a staff login, which cannot open Settings. */
export default async function PasswordPage() {
  await connection();
  await requireOffice();
  return <div><PageHeader title="My password" subtitle="Change the password of your own login" /><Card><ChangePasswordForm /></Card></div>;
}
