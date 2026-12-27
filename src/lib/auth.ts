import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  verifySession,
  type SessionUser,
  type Role,
} from "@/lib/session";
import { prisma } from "@/lib/prisma";
import type { AreaKey } from "@/lib/staff-areas";

export { SESSION_COOKIE, signSession, verifySession, homeForRole } from "@/lib/session";
export type { SessionUser, Role } from "@/lib/session";

// `use cache: private` memoizes the verified session per request on the
// server and lets the client router reuse it for the current user, so
// navigations don't block on `jwtVerify`. It is never stored in a server
// cache across requests.
//
// The JWT alone is not trusted: the account is re-checked in the database so
// a user who was deactivated, deleted or had their role changed loses access
// immediately instead of keeping a valid 7-day token.
export async function getSession(): Promise<SessionUser | null> {
  "use cache: private";
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifySession(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, name: true, email: true, role: true, status: true, staffLogin: { select: { areas: true, mayDelete: true } } },
  });
  if (!user || user.status !== "ACTIVE" || user.role !== session.role) {
    return null;
  }
  const who = { id: user.id, name: user.name, email: user.email };
  // An office login with limits is never called ADMIN here, so a page that does not know about limits refuses it.
  return user.staffLogin ? { ...who, role: "STAFF", ...user.staffLogin } : { ...who, role: user.role };
}

/** A staff login counts as the office, but only for an area it was given. Everybody else stays as they are. */
export function forArea(user: SessionUser, area: AreaKey, deleting = false): SessionUser {
  return user.role === "STAFF" && user.areas?.includes(area) && (!deleting || user.mayDelete) ? { ...user, role: "ADMIN" } : user;
}

/** getSession for addresses that belong to one area of the office. */
export async function sessionFor(area: AreaKey): Promise<SessionUser | null> {
  const user = await getSession();
  return user && forArea(user, area);
}
