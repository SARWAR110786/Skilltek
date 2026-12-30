"use client";

import { Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { AddPanel } from "@/components/add-panel";
import { Alert, Button } from "@/components/ui";
import { importFile, type ImportResult } from "@/lib/import-actions";
import { IMPORTS, type ImportKind } from "@/lib/import-kinds";

/** The Import button. The file is checked first and shown; only "Add" saves it. */
export function ImportPanel({ kind, id = "", template, label = "Import" }: { kind: ImportKind; id?: string; template?: string; label?: string }) {
  const { title, one, many, columns, notes } = IMPORTS[kind];
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, start] = useTransition();
  const count = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

  function send(f: { name: string; text: string }, save: boolean) {
    start(async () => {
      try {
        const r = await importFile(kind, f.text, f.name, id, save);
        setResult(r);
        if (r?.saved !== undefined) { setFile(null); if (input.current) input.current.value = ""; router.refresh(); }
      } catch (e) {
        if (String((e as { digest?: string })?.digest ?? "").startsWith("NEXT_REDIRECT")) throw e;
        setResult({ error: "This did not work. Please check your internet and try again." });
      }
    });
  }
  async function pick(f: File | undefined) {
    setResult(null);
    setFile(null);
    if (!f) return;
    if (/\.(xlsx?|xlsm|ods|numbers)$/i.test(f.name)) return setResult({ error: "This is an Excel file. In Excel press File, Save As, choose CSV, and then choose that file here." });
    if (f.size > 2_000_000) return setResult({ error: "This file is too big. Please use smaller parts." });
    const bytes = await f.arrayBuffer();
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = new TextDecoder("windows-1252").decode(bytes); }
    const next = { name: f.name, text };
    setFile(next);
    send(next, false);
  }

  const problems = result?.problems ?? [];
  return (
    <AddPanel title={title} label={label} icon="upload" subtitle="It only adds new records. Old records are never changed.">
      <div className="grid gap-6 p-5 sm:p-7">
        <section>
          <h3 className="text-lg font-semibold text-slate-900">1. Fill in the template</h3>
          <p className="mt-1">Open it in Excel. Write one {one} in each row, then save it as CSV.</p>
          <a href={template ?? `/api/import/${kind}/template`} className="btn-row mt-3 min-h-11 px-4"><Download className="h-4 w-4" /> {template ? "Download this sheet" : "Download the template"}</a>
          <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-base">
            {columns.map((c) => <div key={c.key} className="contents"><dt className="font-semibold text-slate-900">{c.name}</dt><dd className="text-slate-600">{[c.need ? "Needed" : "Can be empty", c.help].filter(Boolean).join(". ")}</dd></div>)}
          </dl>
          {notes.length > 0 && <ul className="mt-4 grid gap-1 text-base text-slate-600">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </section>
        <section className="border-t border-slate-200 pt-6">
          <label className="block">
            <span className="text-lg font-semibold text-slate-900">2. Choose your file</span>
            <input ref={input} type="file" accept=".csv,text/csv,.xlsx,.xls" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} className="mt-3 block w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-2 text-base text-slate-600 file:mr-3 file:min-h-10 file:rounded-md file:border-0 file:bg-brand-600 file:px-4 file:font-semibold file:text-white" />
          </label>
          <div aria-live="polite" className="mt-4">
            {busy && <p>{result ? "Adding..." : "Checking the file..."}</p>}
            {!busy && result?.error && <Alert tone="error">{result.error}</Alert>}
            {!busy && result?.saved !== undefined && <Alert tone="success">{count(result.saved)} added.</Alert>}
            {!busy && result && !result.error && (
              <>
                {result.saved === undefined && <p className="text-xl font-semibold text-slate-900">{result.ready ? `${count(result.ready)} can be added` : "Nothing new to add"}</p>}
                {Boolean(result.already) && <p className="mt-1">{count(result.already!)} {result.already === 1 ? "is" : "are"} in the portal already and stay{result.already === 1 ? "s" : ""} the same.</p>}
                {result.dates && result.saved === undefined && <p className="mt-1">{result.dates}</p>}
                {problems.length > 0 && (
                  <div className="mt-4">
                    <p className="font-semibold text-rose-700">{problems.length === 100 ? "100 or more rows are" : problems.length === 1 ? "1 row is" : `${problems.length} rows are`} left out. Correct them in your file and import it again.</p>
                    <ul className="mt-2 max-h-72 divide-y divide-slate-200 overflow-y-auto border-y border-slate-200">
                      {problems.map((p) => <li key={p.line} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 py-2 text-base"><span className="text-slate-500">Row {p.line}</span><span className="text-slate-900">{p.text}</span></li>)}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
          {!busy && file && Boolean(result?.ready) && result?.saved === undefined && <Button type="button" className="mt-5" onClick={() => send(file, true)}>Add {count(result!.ready!)}</Button>}
        </section>
      </div>
    </AddPanel>
  );
}
