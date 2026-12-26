"use client";

import Link from "next/link";
import { startTransition } from "react";
import { noteReminder } from "@/app/admin/challans/actions";

/** Opens WhatsApp with the reminder typed. A person presses send there; the portal only notes the date. */
export function Remind({ studentId, name, to, text, last, today }: { studentId: string; name: string; to: string | null; text: string; last: string | null; today: boolean }) {
  if (!to) return <Link href={`/admin/students?edit=${studentId}`} className="btn-row">Add a phone number</Link>;
  return (
    <a
      href={`https://wa.me/${to}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn-row"
      aria-label={`Remind ${name} on WhatsApp${last ? `, last reminded ${last}` : ""}`}
      onClick={(e) => {
        if (today && !confirm(`${name} was already reminded today. Send again?`)) { e.preventDefault(); return; }
        startTransition(() => noteReminder(studentId));
      }}
    >
      Remind
    </a>
  );
}
