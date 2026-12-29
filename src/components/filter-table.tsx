"use client";

import { Children, isValidElement, useId, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { SortableTable } from "@/components/sortable-table";
import { Input } from "@/components/ui";

/**
 * The shared table with a search box above it. Each row sets `data-search`
 * with the words it can be found by (name, roll number). Nothing is sent to
 * the server: the rows are only hidden on this screen.
 */
export function FilterTable({ head, label, children }: { head: ReactNode[]; label: string; children: ReactNode }) {
  const [q, setQ] = useState("");
  const id = useId();
  const words = q.trim().toLowerCase();
  const rows = Children.toArray(children).filter((r) => {
    if (!words || !isValidElement(r)) return true;
    const text = String((r.props as Record<string, unknown>)["data-search"] ?? "").toLowerCase();
    return text.includes(words);
  });
  return (
    <>
      <div className="px-5 pb-4">
        <label htmlFor={id} className="sr-only">{label}</label>
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} placeholder="Name or roll number" autoComplete="off" className="pl-9" />
        </div>
        <p className="sr-only" aria-live="polite">{words ? `${rows.length} found` : ""}</p>
      </div>
      <SortableTable head={head}>
        {rows.length ? rows : <tr><td colSpan={head.length} className="px-4 py-10 text-center text-slate-600">No student matches “{q.trim()}”.</td></tr>}
      </SortableTable>
    </>
  );
}
