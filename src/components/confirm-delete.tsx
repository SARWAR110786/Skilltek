"use client";

import { useState } from "react";
import { Ask } from "@/components/ask";
import { useMayDelete } from "@/components/access";
import { Button } from "@/components/ui";

export function ConfirmDelete({
  action,
  message = "Are you sure you want to delete this item? This action cannot be undone.",
  confirmLabel = "Delete",
  triggerClassName = "btn-row btn-bin",
  fields,
  children,
}: {
  action: (formData: FormData) => void;
  message?: string;
  confirmLabel?: string;
  triggerClassName?: string;
  fields?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const allowed = useMayDelete();
  const cut = message.indexOf("?") + 1;
  const title = cut > 0 ? message.slice(0, cut) : "Delete this?";
  const rest = (cut > 0 ? message.slice(cut) : message).trim();

  if (!allowed) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClassName} aria-label={triggerClassName.includes("btn-bin") ? "Delete" : undefined} title="Delete">
        {children}
      </button>
      {open && (
        <Ask
          title={title}
          onClose={() => setOpen(false)}
          actions={
            <form action={action} onSubmit={() => setOpen(false)}>
              {fields}
              <Button type="submit" variant="danger">{confirmLabel}</Button>
            </form>
          }
        >
          <p className="mt-2 text-slate-600">{rest || "This cannot be undone."}</p>
        </Ask>
      )}
    </>
  );
}
