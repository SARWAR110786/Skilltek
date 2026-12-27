import { requireUser } from "@/lib/guard";
import { AskButton } from "@/components/ask";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Textarea,
} from "@/components/ui";
import { updateSettings } from "./actions";
import { ChangePasswordForm } from "./ChangePasswordForm";

async function getSettings() {
  await connection();
  return prisma.setting.findUnique({ where: { id: "singleton" } });
}

export default async function SettingsPage() {
  await requireUser("ADMIN");
  const s = await getSettings();

  return (
    <div>
      <PageHeader title="Settings" subtitle="Institute information used across the site" />

      <Card>
        <CardHeader title="Institute profile" />
        <form action={updateSettings} className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Institute name"><Input name="instituteName" defaultValue={s?.instituteName ?? "SkillTek"} /></Field>
          <Field label="Tagline"><Input name="tagline" defaultValue={s?.tagline ?? ""} /></Field>
          <Field label="Email"><Input name="email" type="email" defaultValue={s?.email ?? ""} /></Field>
          <Field label="Phone"><Input name="phone" defaultValue={s?.phone ?? ""} /></Field>
          <div className="md:col-span-2">
            <Field label="Address"><Input name="address" defaultValue={s?.address ?? ""} /></Field>
          </div>
          <Field label="Currency" hint="e.g. PKR, USD, INR"><Input name="currency" defaultValue={s?.currency ?? "PKR"} /></Field>

          <div className="md:col-span-2 mt-2 border-t border-slate-100 pt-4">
            <h3 className="font-semibold text-slate-800">Banking / payment details</h3>
            <p className="text-base text-slate-500">
              These appear automatically on every fee challan so students know where to pay.
            </p>
          </div>
          <Field label="Bank name"><Input name="bankName" defaultValue={s?.bankName ?? ""} placeholder="e.g. Meezan Bank" /></Field>
          <Field label="Branch"><Input name="bankBranch" defaultValue={s?.bankBranch ?? ""} placeholder="e.g. Gulberg III, Lahore" /></Field>
          <Field label="Account title"><Input name="bankAccountTitle" defaultValue={s?.bankAccountTitle ?? ""} placeholder="e.g. SkillTek Institute" /></Field>
          <Field label="Account number"><Input name="bankAccountNumber" defaultValue={s?.bankAccountNumber ?? ""} placeholder="e.g. 01234567890123" /></Field>
          <div className="md:col-span-2">
            <Field label="IBAN"><Input name="bankIban" defaultValue={s?.bankIban ?? ""} placeholder="e.g. PK00MEZN0000000123456789" /></Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Payment instructions">
              <Textarea
                name="paymentInstructions"
                rows={2}
                defaultValue={s?.paymentInstructions ?? ""}
                placeholder="e.g. Submit a copy of this challan at any branch or via online transfer."
              />
            </Field>
          </div>

          <div className="md:col-span-2"><AskButton ask="Save the institute settings?" yes="Yes, save" review>Save settings</AskButton></div>
        </form>
      </Card>

      <Card className="mt-6">
        <CardHeader
          title="Account security"
          subtitle="Change the password used to sign in to the admin portal"
        />
        <ChangePasswordForm />
      </Card>
    </div>
  );
}
