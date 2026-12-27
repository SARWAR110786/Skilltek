"use client";

import { useState } from "react";
import { Input, Select } from "@/components/ui";

const FEES = [
  "Monthly Fee",
  "Admission Fee",
  "ID Card Fee",
  "Exam Fee",
  "Registration Fee",
  "Certificate Fee",
  "Transport Fee",
  "Other",
];

const OTHER = "__other__";

type Row = { key: number; label: string; custom: string; amount: string };

export function FeeItems({ start }: { start?: { label: string; amount: number }[] } = {}) {
  const [rows, setRows] = useState<Row[]>(
    start?.length
      ? start.map((it, i) => (FEES.includes(it.label) ? { key: i, label: it.label, custom: "", amount: String(it.amount) } : { key: i, label: OTHER, custom: it.label, amount: String(it.amount) }))
      : [{ key: 0, label: "Monthly Fee", custom: "", amount: "" }],
  );
  const [next, setNext] = useState(start?.length ?? 1);

  const total = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  function add() {
    setRows((r) => [...r, { key: next, label: "", custom: "", amount: "" }]);
    setNext((n) => n + 1);
  }

  function remove(key: number) {
    setRows((r) => (r.length > 1 ? r.filter((x) => x.key !== key) : r));
  }

  function update(key: number, patch: Partial<Row>) {
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <div key={row.key} data-fee className="grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem] items-center gap-2 max-sm:border-b max-sm:border-slate-200 max-sm:pb-3 sm:grid-cols-[minmax(0,1fr)_9rem_2.75rem_2.75rem]">
          {row.label === OTHER ? (
            <div className="flex items-center gap-3 max-sm:col-span-3">
              <div className="min-w-0 flex-1">
                <Input
                  aria-label="Fee type"
                name="feeLabel"
                  value={row.custom}
                  onChange={(e) => update(row.key, { custom: e.target.value })}
                  placeholder="Type fee name (e.g. Library Fee)"
                  autoFocus
                />
              </div>
              <button
                type="button"
                onClick={() => update(row.key, { label: "", custom: "" })}
                className="min-h-11 shrink-0 cursor-pointer font-semibold text-brand-600 hover:text-brand-700"
              >
                Use list
              </button>
            </div>
          ) : (
            <div className="min-w-0 max-sm:col-span-3">
              <Select
                aria-label="Fee type"
                name="feeLabel"
                value={row.label}
                onChange={(e) => update(row.key, { label: e.target.value, custom: "" })}
              >
                <option value="">Select fee type…</option>
                {FEES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="min-w-0">
            <Input
              type="number"
              min={0}
              step="any"
              name="feeAmount"
              value={row.amount}
              onChange={(e) => update(row.key, { amount: e.target.value })}
              placeholder="Amount"
              aria-label="Amount"
              className="text-right max-sm:text-left"
            />
          </div>

          <button
            type="button"
            onClick={add}
            aria-label="Add another fee"
            title="Add another fee"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg cursor-pointer border border-slate-300 text-xl leading-none text-slate-700 transition hover:border-brand-600 hover:text-brand-700"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => remove(row.key)}
            disabled={rows.length === 1}
            aria-label="Remove fee"
            title="Remove"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-lg leading-none text-slate-500 transition hover:bg-slate-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ×
          </button>
        </div>
      ))}

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-1">
        <span className="text-sm text-slate-500">
          Use + to add another fee.
        </span>
        <span className="ml-auto shrink-0 text-lg font-semibold tabular-nums text-slate-900">
          Total: Rs {total.toLocaleString("en-US")}
        </span>
      </div>
    </div>
  );
}
