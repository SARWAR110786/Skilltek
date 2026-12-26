"use server";

import { revalidatePath } from "next/cache";
import { academyDost, type NewLogin } from "@/lib/academy-dost";
import { requireUser } from "@/lib/guard";

export type FormState = { error?: string; done?: string };
export type LoginMade = { error?: string; login?: NewLogin };

const fields = (form: FormData) =>
  Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));

async function send<T extends { error?: string }>(action: string, form: FormData): Promise<T> {
  await requireUser("ADMIN");
  const answer = await academyDost<T>(action, fields(form));
  if (!answer.error) revalidatePath("/admin/institutes", "layout");
  return answer as T;
}

export async function createInstitute(_: LoginMade, form: FormData) { return send<LoginMade>("create", form); }
export async function resetAdminPassword(_: LoginMade, form: FormData) { return send<LoginMade>("resetPassword", form); }
export async function updateInstitute(_: FormState, form: FormData) { return send<FormState>("update", form); }
export async function addPayment(_: FormState, form: FormData) { return send<FormState>("addPayment", form); }
export async function deletePayment(_: FormState, form: FormData) { return send<FormState>("deletePayment", form); }
export async function setInstituteStatus(_: FormState, form: FormData) { return send<FormState>("setStatus", form); }
export async function upgradePlan(_: FormState, form: FormData) { return send<FormState>("upgrade", form); }
export async function cancelPlan(_: FormState, form: FormData) { return send<FormState>("cancel", form); }
export async function keepPlan(_: FormState, form: FormData) { return send<FormState>("keep", form); }
