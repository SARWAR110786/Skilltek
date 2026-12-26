import { createHash, createPrivateKey, createPublicKey, hkdfSync, randomUUID, type KeyObject } from "node:crypto";
import { SignJWT } from "jose";
import { ACADEMY_DOST_URL } from "@/lib/institute";

/**
 * SkillTek manages the institutes of Academy Dost from its admin portal. Academy Dost keeps its own database; this file
 * only sends signed requests to it. Nothing here reads or writes the SkillTek database.
 *
 * The signing key is made from AUTH_SECRET, so no new setting is needed. Academy Dost knows only the public half.
 */
const API = process.env.ACADEMY_DOST_API ?? ACADEMY_DOST_URL;

let key: KeyObject | undefined;
function privateKey(): KeyObject {
  if (key) return key;
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set.");
  const seed = Buffer.from(hkdfSync("sha256", secret, "", "academydost-institutes-v1", 32));
  // An Ed25519 private key in its standard form: a fixed beginning and the 32 bytes.
  return (key = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), seed]), format: "der", type: "pkcs8" }));
}

export function academyDostPublicKey() {
  const { kty, crv, x } = createPublicKey(privateKey()).export({ format: "jwk" });
  return { kty, crv, x };
}

export type Plan = { id: string; name: string; maxStudents: number | null; monthlyPrice: number | null };
/** Worked out by Academy Dost, so both portals always say the same. */
export type Subscription = {
  plan: Plan | null; limit: number | null; next: Plan | null; billing: "MONTHLY" | "YEARLY" | null; expiresAt: string | null; daysLeft: number | null; closesAt: string | null;
  phase: "open" | "soon" | "grace" | "closed"; limitState: "ok" | "near" | "over"; upgradeBy: string | null;
};
export type Institute = {
  id: string; name: string; slug: string; code: string; city: string | null; phone: string | null; planId: string | null;
  status: "TRIAL" | "ACTIVE" | "SUSPENDED"; trialEndsAt: string | null; studentLimit: number | null; createdAt: string; students: number;
  addressLive: boolean; cancelledAt: string | null; endsAt: string | null; refundDue: number | null; sub: Subscription;
};
export type InstituteRow = Institute & { paidUntil: string | null };
export type InstituteFull = Institute & {
  codeLocked: boolean;
  admins: { id: string; name: string; email: string }[];
  payments: { id: string; amount: number; periodStart: string; periodEnd: string; paidAt: string | null; method: string | null }[];
  bigger: { id: string; name: string; price: number }[];
  leaving: { endsAt: string; refund: number; months: number; paid: number } | null;
};
export type NewLogin = { institute: string; email: string; password: string; phone: string | null; id: string };

const AWAY = "Academy Dost does not answer now. Nothing was changed. Please try again in a minute.";

/** Sends one signed request. Problems come back as `error`, in words the admin can read. Check the admin's session first. */
export async function academyDost<T>(action: string, data: Record<string, string> = {}): Promise<Partial<T> & { error?: string }> {
  const body = JSON.stringify({ action, data });
  try {
    const token = await new SignJWT({ body: createHash("sha256").update(body).digest("hex") })
      .setProtectedHeader({ alg: "EdDSA" }).setIssuer("skilltek").setAudience("academydost-institutes")
      .setJti(randomUUID()).setIssuedAt().setExpirationTime("60s").sign(privateKey());
    const res = await fetch(`${API}/api/institutes`, {
      method: "POST", body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "SkillTek/1.0" },
    });
    if (!res.ok) console.error(`[academy dost] ${action}: ${res.status}`);
    const answer = await res.json().catch(() => null);
    return answer && res.status !== 401 ? answer : ({ error: AWAY } as Partial<T> & { error: string });
  } catch (error) {
    console.error(`[academy dost] ${action}:`, error);
    return { error: AWAY } as Partial<T> & { error: string };
  }
}

/** One plain answer to "how is this institute doing?" */
export function stateOf(i: Pick<Institute, "status" | "cancelledAt" | "sub">): { text: string; tone: "green" | "blue" | "red" | "gray" } {
  const { phase, daysLeft } = i.sub;
  const left = daysLeft !== null && daysLeft <= 1 ? "ends within 1 day" : `${daysLeft} days left`;
  if (i.status === "SUSPENDED") return { text: "Paused", tone: "gray" };
  if (i.cancelledAt) return { text: phase === "closed" ? "Left" : "Cancelled", tone: "gray" };
  if (phase === "closed") return { text: "View only", tone: "red" };
  if (phase === "grace") return { text: i.status === "TRIAL" ? "Trial ended" : "Payment due", tone: "red" };
  if (i.status === "TRIAL") return { text: daysLeft === null ? "Trial" : `Trial, ${left}`, tone: "blue" };
  return phase === "soon" ? { text: `Paid, ${left}`, tone: "blue" } : { text: "Active", tone: "green" };
}

/** The renewal reminder, typed in WhatsApp. A person presses send. Null when it is not needed or there is no phone. */
export function renewalLink(i: Institute, date: (d: string) => string): string | null {
  const { expiresAt, phase, plan, billing } = i.sub;
  if (!i.phone || !expiresAt || phase === "open" || i.cancelledAt || i.status === "SUSPENDED") return null;
  const price = plan?.monthlyPrice ? ` The ${plan.name} plan is Rs ${plan.monthlyPrice.toLocaleString("en-US")} a month, or Rs ${(plan.monthlyPrice * 10).toLocaleString("en-US")} a year.` : "";
  const what = billing ? "Academy Dost plan" : "free trial of Academy Dost";
  const text = `Assalam o alaikum. The ${what} for ${i.name} ${phase === "soon" ? "ends" : "ended"} on ${date(expiresAt)}.${price} Please ${billing ? "renew it" : "choose a plan"} so your work does not stop. Your data is safe. Thank you, SkillTek.`;
  return `https://wa.me/92${i.phone.replace(/\D/g, "").replace(/^(0092|92|0)/, "")}?text=${encodeURIComponent(text)}`;
}
