"use client";

import { Children, cloneElement, isValidElement, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * The portal's shared table. Click a column heading to sort its rows
 * ascending, click again for descending, a third time for the original order.
 *
 * Rows come from server components as React elements, so the value of a cell
 * is read from its text. A cell may set `data-sort-value` to sort by something
 * other than what it shows. Rows that must stay at the bottom (totals) set
 * `data-pin="bottom"`; an "empty" row (one cell spanning the table) stays too.
 */

type Dir = "asc" | "desc";

const NOT_SORTABLE = new Set(["", "actions", "action"]);

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(" ");
  if (isValidElement(node)) {
    const props = node.props as Record<string, unknown>;
    if (props["data-sort-value"] != null) return String(props["data-sort-value"]);
    // Inputs on a sheet (e.g. marks) sort by what they hold.
    if (node.type === "input" && props.defaultValue != null) return String(props.defaultValue);
    return textOf(props.children as ReactNode);
  }
  return ""; // lazy or unknown nodes: nothing to read
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** "05 Nov 2026" or "05 Nov 2026, 14:30" → timestamp. */
function asDate(t: string): number | null {
  const m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})(?:,? (\d{1,2}):(\d{2}))?/.exec(t);
  if (!m || !(m[2].toLowerCase() in MONTHS)) return null;
  return Date.UTC(+m[3], MONTHS[m[2].toLowerCase()], +m[1], +(m[4] ?? 0), +(m[5] ?? 0));
}

/** "Rs 25,000", "83.5", "12 / 15", "45%", "#3" → the leading number. */
function asNumber(t: string): number | null {
  const m = /^(?:Rs\.?\s*|\$|#)?(-?[\d,]*\.?\d+)/.exec(t);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function headingText(h: ReactNode): string {
  return textOf(h).trim();
}

function isPinned(row: ReactNode): boolean {
  if (!isValidElement(row)) return true;
  const props = row.props as Record<string, unknown>;
  if (props["data-pin"] === "bottom") return true;
  const cells = Children.toArray(props.children as ReactNode).filter(isValidElement);
  if (cells.length === 1) {
    const span = Number((cells[0].props as Record<string, unknown>).colSpan ?? 1);
    return span > 1; // "No records yet" row
  }
  return false;
}

function cellText(row: ReactNode, col: number): string {
  if (!isValidElement(row)) return "";
  const cells = Children.toArray((row.props as { children?: ReactNode }).children).filter(isValidElement);
  return textOf(cells[col] as ReactNode).replace(/\s+/g, " ").trim();
}

/** Gives each cell the name of its column, so a phone can show the row as a card. */
function labelled(row: ReactNode, labels: string[], main: number, side: number): ReactNode {
  if (!isValidElement(row) || row.type !== "tr") return row;
  let col = 0;
  const cells = Children.map((row.props as { children?: ReactNode }).children, (cell) => {
    if (!isValidElement(cell)) return cell;
    const span = Number((cell.props as { colSpan?: number }).colSpan ?? 1), at = col, label = labels[col] ?? "";
    col += span;
    const text = textOf(cell).replace(/\s+/g, " ").trim();
    return cloneElement(cell as ReactElement<Record<string, unknown>>, { "data-label": span > 1 ? undefined : NOT_SORTABLE.has(label.toLowerCase()) ? "" : label,
      ...(span === 1 && { "data-main": at === main ? "" : undefined, "data-side": at === side ? "" : undefined, "data-empty": at !== main && (text === "—" || text === "-" || (text === "" && !Children.toArray((cell.props as { children?: ReactNode }).children).length)) ? "" : undefined, "data-long": text.length > 30 || (label === "Files" && !/^\d*$/.test(text)) ? "" : undefined }) });
  });
  return cloneElement(row as ReactElement<{ children?: ReactNode }>, {}, cells);
}

export function SortableTable({ head, children, wide, main, side }: { head: ReactNode[]; children: ReactNode; wide?: boolean; main?: number; side?: number }) {
  const [sort, setSort] = useState<{ col: number; dir: Dir } | null>(null);

  const rows = useMemo(() => {
    const all = Children.toArray(children);
    if (!sort) return all;
    const body = all.filter((r) => !isPinned(r));
    const pinned = all.filter(isPinned);

    const values = body.map((r) => {
      const t = cellText(r, sort.col);
      return { r, t, d: asDate(t), n: asNumber(t) };
    });
    const filled = values.filter((v) => v.t && v.t !== "—" && v.t !== "-");
    const most = (k: "d" | "n") => filled.length > 0 && filled.filter((v) => v[k] != null).length >= filled.length * 0.8;
    const kind: "d" | "n" | "s" = most("d") ? "d" : most("n") ? "n" : "s";

    const sign = sort.dir === "asc" ? 1 : -1;
    const sorted = values
      .map((v, i) => ({ ...v, i }))
      .sort((a, b) => {
        const ea = !a.t || a.t === "—" || a.t === "-";
        const eb = !b.t || b.t === "—" || b.t === "-";
        if (ea !== eb) return ea ? 1 : -1; // empty cells always last
        let c = 0;
        if (kind === "d") c = (a.d ?? Infinity) - (b.d ?? Infinity);
        else if (kind === "n") c = (a.n ?? Infinity) - (b.n ?? Infinity);
        else c = a.t.localeCompare(b.t, undefined, { numeric: true, sensitivity: "base" });
        return c * sign || a.i - b.i;
      });
    return [...sorted.map((v) => v.r), ...pinned];
  }, [children, sort]);

  function toggle(col: number) {
    setSort((s) =>
      !s || s.col !== col ? { col, dir: "asc" } : s.dir === "asc" ? { col, dir: "desc" } : null,
    );
  }

  const labels = head.map(headingText);
  // On a phone each row is a card. A date or a rank does not name a row, so the next column does.
  const mainCol = main ?? (labels.length > 2 && ["date", "rank", "#"].includes(labels[0]?.toLowerCase()) ? 1 : 0);
  const sideCol = side ?? ["Amount", "Outstanding", "Status", "Overall"].map((l) => labels.indexOf(l)).find((i) => i > 0 && i !== mainCol) ?? -1;
  const sortable = labels.map((l, i) => ({ l, i })).filter(({ l }) => !NOT_SORTABLE.has(l.toLowerCase()));

  return (
    <div className="table-box">
      <div className={cn("overflow-x-auto", wide || head.length > 5 ? "stack-l" : head.length > 4 ? "stack-m" : "stack-s")}>
      {rows.length > 10 && (
        <label className="table-sort items-center gap-3 border-b border-slate-200 px-5 pb-4 text-slate-600">
          <span className="shrink-0">Sort by</span>
          <select
            className="min-h-11 w-full max-w-80 rounded-lg border border-slate-400/70 bg-white px-3 text-base text-slate-900"
            value={sort ? `${sort.col} ${sort.dir}` : ""}
            onChange={(e) => { const [c, d] = e.target.value.split(" "); setSort(d ? { col: Number(c), dir: d as Dir } : null); }}
          >
            <option value="">Usual order</option>
            {sortable.map(({ l, i }) => [
              <option key={`${i}a`} value={`${i} asc`}>{l}, low to high</option>,
              <option key={`${i}d`} value={`${i} desc`}>{l}, high to low</option>,
            ])}
          </select>
        </label>
      )}
      <table className="stack-table w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-[15px] text-slate-600">
            {head.map((h, i) => {
              const label = headingText(h);
              const sortable = !NOT_SORTABLE.has(label.toLowerCase());
              const active = sort?.col === i;
              return (
                <th
                  key={i}
                  className="whitespace-nowrap px-4 py-3 font-semibold"
                  aria-sort={active ? (sort?.dir === "asc" ? "ascending" : "descending") : undefined}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => toggle(i)}
                      title="Sort ascending / descending"
                      className={cn(
                        "group inline-flex cursor-pointer items-center gap-1 transition-colors hover:text-slate-800",
                        active && "text-brand-700",
                      )}
                    >
                      {h}
                      {active ? (
                        sort?.dir === "asc" ? (
                          <ArrowUp className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-0 group-hover:opacity-80 group-focus-visible:opacity-80" />
                      )}
                    </button>
                  ) : (
                    h
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70">{rows.map((r) => labelled(r, labels, mainCol, sideCol))}</tbody>
      </table>
      </div>
    </div>
  );
}
