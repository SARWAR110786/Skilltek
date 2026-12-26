import { logoBytes } from "@/lib/brand";

/** The logo for the preview of cards. */
export function GET() {
  return new Response(logoBytes(), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
}
