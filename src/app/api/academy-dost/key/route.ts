import { connection } from "next/server";
import { academyDostPublicKey } from "@/lib/academy-dost";

/** The public half of the key, so Academy Dost can check that a request really comes from this portal. Safe to show. */
export async function GET() {
  await connection();
  return Response.json(academyDostPublicKey(), { headers: { "Cache-Control": "no-store" } });
}
