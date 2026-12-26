/** A web address a student or teacher typed or pasted. "drive.google.com/x" works too. Null when it is not one. */
export function cleanLink(text: string): string | null {
  const t = text.trim();
  if (!t || /\s/.test(t) || t.length > 1000) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return (u.protocol === "https:" || u.protocol === "http:") && /\.[a-z]{2,}$/i.test(u.hostname) && !u.username ? u.href : null;
  } catch { return null; }
}

/** Splits a text at its web addresses: every second part is an address. */
export const atLinks = (text: string) => text.split(/(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g);
