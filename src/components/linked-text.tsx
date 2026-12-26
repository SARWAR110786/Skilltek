import { atLinks } from "@/lib/links";

const NAMES: [RegExp, string][] = [[/(^|\.)drive\.google\.com$/, "Google Drive"], [/(^|\.)docs\.google\.com$/, "Google Docs"], [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)(onedrive\.live\.com|1drv\.ms|sharepoint\.com)$/, "OneDrive"], [/(^|\.)dropbox\.com$/, "Dropbox"], [/(^|\.)github\.com$/, "GitHub"], [/(^|\.)canva\.com$/, "Canva"]];
const nameOf = (url: string) => { try { const h = new URL(url).hostname; return NAMES.find(([r]) => r.test(h))?.[1] ?? h.replace(/^www\./, ""); } catch { return url; } };

/** A text whose web addresses can be opened. The real place is named, so nobody is surprised. */
export function LinkedText({ children }: { children: string }) {
  return <>{atLinks(children).map((t, i) => (i % 2 ? <a key={i} href={t} target="_blank" rel="noopener noreferrer nofollow" title={t} className="font-semibold text-brand-600 underline underline-offset-4">Open link ({nameOf(t)})</a> : t))}</>;
}
