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

export type Institute = {
  id: string; name: string; slug: string; code: string; city: string | null; phone: string | null;
  status: "TRIAL" | "ACTIVE" | "SUSPENDED"; trialEndsAt: string | null; studentLimit: number | null; createdAt: string; students: number;
};
export type InstituteRow = Institute & { paidUntil: string | null };
export type InstituteFull = Institute & {
  codeLocked: boolean;
  admins: { id: string; name: string; email: string }[];
  payments: { id: string; amount: number; periodStart: string; periodEnd: string; paidAt: string | null; method: string | null }[];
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
export function stateOf(i: { status: string; trialEndsAt: string | null; paidUntil: string | null }): { text: string; tone: "green" | "blue" | "red" | "gray" } {
  const days = (d: string) => Math.ceil((Date.parse(d) - Date.now()) / 86_400_000);
  if (i.status === "SUSPENDED") return { text: "Paused", tone: "gray" };
  if (i.status === "TRIAL") {
    const left = i.trialEndsAt ? days(i.trialEndsAt) : 0;
    return left > 0 ? { text: `Trial, ${left} day${left === 1 ? "" : "s"} left`, tone: "blue" } : { text: "Trial ended", tone: "red" };
  }
  if (i.paidUntil && days(i.paidUntil) <= -1) return { text: "Payment due", tone: "red" };
  return { text: "Active", tone: "green" };
}
