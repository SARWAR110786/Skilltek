"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui";

/** The one question box of the portal. Opens over everything; Escape or Cancel closes it and nothing is changed. */
export function Ask({ title, onClose, children, actions }: { title: string; onClose: () => void; children?: ReactNode; actions: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={box}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }}
      onClick={(e) => { e.stopPropagation(); if (e.target === box.current) onClose(); }}
      className="ask m-auto w-[calc(100vw-2rem)] max-w-md rounded-xl bg-white p-0 text-left text-base font-normal text-slate-700"
    >
      <div className="p-6">
        <h2 className="text-xl font-semibold leading-snug text-slate-900">{title}</h2>
        {children}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-6 py-4">
        <Button type="button" variant="secondary" autoFocus onClick={onClose}>Cancel</Button>
        {actions}
      </div>
    </dialog>
  );
}

type Row = [label: string, value: string];

/** Reads the form as the person filled it in, so they can check it before it is saved. Passwords are never shown. */
function readForm(form: HTMLFormElement): Row[] {
  const rows: Row[] = [];
  let fees = 0;
  const people = form.querySelectorAll('input[name="studentIds"]').length;
  if (people) rows.push(["Students", String(people)]);
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input[name],select[name],textarea[name]").forEach((el) => {
    if (el.type === "hidden" || el.type === "password" || el.disabled || el.name === "feeAmount") return;
    if (el.name === "feeLabel") {
      const amount = Number(el.closest("[data-fee]")?.querySelector<HTMLInputElement>('[name="feeAmount"]')?.value || 0);
      if (el.value) { rows.push([el.value, `Rs ${amount.toLocaleString("en-US")}`]); fees += amount; }
      return;
    }
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      if (!el.checked) return;
      const text = el.closest("label")?.textContent?.trim() ?? "";
      const last = rows[rows.length - 1];
      if (el.name === "courseIds") { if (last?.[0] === "Courses") last[1] += `, ${text}`; else rows.push(["Courses", text]); }
      else if (text) rows.push([text, "Yes"]);
      return;
    }
    const label = el.closest("label")?.querySelector("span")?.firstChild?.textContent?.trim() || el.getAttribute("aria-label") || "";
    const value = el instanceof HTMLSelectElement ? (el.value ? el.selectedOptions[0]?.text : "") : el instanceof HTMLInputElement && el.type === "file" ? [...(el.files ?? [])].map((f) => f.name).join(", ") : el.type === "date" && el.value ? new Date(`${el.value}T00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : el.value.trim();
    if (label && value) rows.push([label, value.length > 90 ? `${value.slice(0, 90)}…` : value]);
  });
  if (people && fees) rows.push(["Total to bill", `Rs ${(people * fees).toLocaleString("en-US")}`]);
  return rows;
}

/**
 * A submit button that asks first. It only stands in front of the form: the same form, with the same
 * fields and the same server action, is sent after "Yes".
 */
export function AskButton({ ask, note, yes, review = false, children, ...props }: Omit<ComponentProps<typeof Button>, "type"> & { ask: string; note?: string; yes: string; review?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const agreed = useRef(false);
  return (
    <>
      <Button
        {...props}
        type="submit"
        onClick={(e) => {
          if (agreed.current) { agreed.current = false; return; }
          e.preventDefault();
          button.current = e.currentTarget;
          const form = e.currentTarget.form;
          if (form?.reportValidity()) setRows(review ? readForm(form) : []);
        }}
      >
        {children}
      </Button>
      {rows && (
        <Ask
          title={ask}
          onClose={() => setRows(null)}
          actions={
            <Button
              type="button"
              variant={props.variant === "danger" ? "danger" : "primary"}
              onClick={() => {
                setRows(null);
                agreed.current = true;
                button.current?.click();
              }}
            >
              {yes}
            </Button>
          }
        >
          {note && <p className="mt-2 text-slate-600">{note}</p>}
          {rows.length > 0 && (
            <dl className="mt-4 max-h-[46vh] divide-y divide-slate-200 overflow-y-auto border-y border-slate-200">
              {rows.map(([k, v], i) => (
                <div key={i} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-2">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="break-words font-semibold text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Ask>
      )}
    </>
  );
}

/** Sign out, after one question. Posts to the same address as before. */
export function SignOut({ className, children }: { className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="Sign out" title="Sign out" onClick={() => setOpen(true)} className={className}>{children}</button>
      {open && (
        <Ask
          title="Sign out of the portal?"
          onClose={() => setOpen(false)}
          actions={<form action="/api/auth/logout" method="post"><Button type="submit">Sign out</Button></form>}
        >
          <p className="mt-2 text-slate-600">You will need your email and password to come back.</p>
        </Ask>
      )}
    </>
  );
}
