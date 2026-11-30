"use client";

import { useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { FileDrop, Note } from "./FileDrop";
import { baseName, download, loadJSZip } from "./lib";
import { btn, btnGhost, formatBytes, input, label } from "./ui";

const FORMATS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
type Fmt = keyof typeof FORMATS;

async function convert(file: File, fmt: Fmt, q: number): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = URL.createObjectURL(file);
  });
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  if (fmt === "image/jpeg") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(img.src);
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("convert"))), fmt, q));
}

export function ImageConverter() {
  const [files, setFiles] = useState<File[]>([]);
  const [fmt, setFmt] = useState<Fmt>("image/jpeg");
  const [q, setQ] = useState(90);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const ext = FORMATS[fmt];
      const out = await Promise.all(files.map(async (f) => ({ name: `${baseName(f)}.${ext}`, blob: await convert(f, fmt, q / 100) })));
      if (out.length === 1) download(out[0].blob, out[0].name);
      else {
        const JSZip = await loadJSZip();
        const zip = new JSZip();
        const used = new Set<string>();
        out.forEach(({ name, blob }, i) => {
          const n = used.has(name) ? name.replace(/(\.\w+)$/, `-${i + 1}$1`) : name;
          used.add(n);
          zip.file(n, blob);
        });
        download(await zip.generateAsync({ type: "blob" }), `skilltek-images-${ext}.zip`);
      }
    } catch {
      setError("One of the images couldn't be converted. Please remove it and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <FileDrop accept="image/*" multiple compact={files.length > 0} title={files.length ? "Add more images" : "Choose images"} onFiles={(f) => setFiles((v) => [...v, ...f.filter((x) => x.type.startsWith("image/"))].slice(0, 100))} />
      {files.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {files.map((f, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate text-white">{f.name}</span>
              <span className="text-xs text-slate-400">{formatBytes(f.size)}</span>
              <button type="button" aria-label="Remove" className="rounded p-1 text-rose-300 hover:bg-white/10" onClick={() => setFiles((v) => v.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
      <div className="grid max-w-xl gap-4 sm:grid-cols-2">
        <label>
          <span className={label}>Convert to</span>
          <select className={input} value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
            <option className="bg-slate-900" value="image/jpeg">JPG</option>
            <option className="bg-slate-900" value="image/png">PNG (keeps transparency)</option>
            <option className="bg-slate-900" value="image/webp">WebP (smallest)</option>
          </select>
        </label>
        <label>
          <span className={label}>Quality: {q}%</span>
          <input type="range" min={40} max={100} value={q} disabled={fmt === "image/png"} onChange={(e) => setQ(+e.target.value)} className="mt-3 w-full accent-indigo-500" />
        </label>
      </div>
      {error && <Note error>{error}</Note>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={!files.length || busy} onClick={run}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Convert {files.length || ""} image{files.length === 1 ? "" : "s"}
        </button>
        {files.length > 0 && <button type="button" className={btnGhost} onClick={() => setFiles([])}>Clear</button>}
      </div>
    </div>
  );
}
