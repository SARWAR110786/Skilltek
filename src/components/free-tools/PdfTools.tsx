"use client";

/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Download, FileText, Loader2, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import { FileDrop, Note } from "./FileDrop";
import { baseName, download, friendlyError, loadJSZip, loadPdfJs, loadPdfLib, parseRanges, pdfBlob, pdfThumbs } from "./lib";
import { btn, btnGhost, formatBytes, input, label, panel } from "./ui";

/* ---------------- shared bits ---------------- */

function useThumbs(file: File | null) {
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setThumbs([]);
    setError("");
    if (!file) return;
    let live = true;
    setLoading(true);
    const acc: string[] = [];
    pdfThumbs(file, 160, (i, url) => {
      acc[i] = url;
      if (live) setThumbs([...acc]);
    })
      .catch((e) => live && setError(friendlyError(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [file]);
  return { thumbs, loading, error };
}

function Working({ busy, text }: { busy: boolean; text: string }) {
  return busy ? (
    <span className="inline-flex items-center gap-2 text-sm text-slate-300">
      <Loader2 className="h-4 w-4 animate-spin" /> {text}
    </span>
  ) : null;
}

function PickedFile({ file, onClear, pages }: { file: File; onClear: () => void; pages?: number }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <FileText className="h-8 w-8 shrink-0 text-rose-300" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-white">{file.name}</p>
        <p className="text-xs text-slate-400">
          {formatBytes(file.size)}
          {pages ? ` · ${pages} page${pages > 1 ? "s" : ""}` : ""}
        </p>
      </div>
      <button type="button" onClick={onClear} aria-label="Remove file" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

const thumbBox = "relative overflow-hidden rounded-xl border bg-white shadow-sm transition";

/* ---------------- Merge ---------------- */

export function MergePdf() {
  const [files, setFiles] = useState<{ id: string; file: File }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const move = (i: number, d: number) =>
    setFiles((v) => {
      const a = [...v];
      const j = i + d;
      if (j >= 0 && j < a.length) [a[i], a[j]] = [a[j], a[i]];
      return a;
    });
  const merge = async () => {
    setBusy(true);
    setError("");
    try {
      const { PDFDocument } = await loadPdfLib();
      const out = await PDFDocument.create();
      for (const { file } of files) {
        const src = await PDFDocument.load(await file.arrayBuffer());
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p: any) => out.addPage(p));
      }
      download(pdfBlob(await out.save()), "skilltek-merged.pdf");
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-5">
      <FileDrop
        accept="application/pdf"
        multiple
        compact={files.length > 0}
        title={files.length ? "Add more PDFs" : "Choose PDF files"}
        onFiles={(f) => setFiles((v) => [...v, ...f.filter((x) => x.type == "application/pdf" || x.name.endsWith(".pdf")).map((file) => ({ id: Math.random().toString(36), file }))])}
      />
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map(({ id, file }, i) => (
            <div key={id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-rose-500/15 text-sm font-bold text-rose-300">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{file.name}</p>
                <p className="text-xs text-slate-400">{formatBytes(file.size)}</p>
              </div>
              <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" aria-label="Remove" onClick={() => setFiles((v) => v.filter((x) => x.id !== id))} className="rounded-lg p-2 text-rose-300 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
      {error && <Note error>{error}</Note>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={files.length < 2 || busy} onClick={merge}>
          <Download className="h-4 w-4" /> Merge {files.length > 1 ? `${files.length} PDFs` : "PDFs"}
        </button>
        <Working busy={busy} text="Merging…" />
        {files.length === 1 && <Note>Add at least one more PDF.</Note>}
      </div>
    </div>
  );
}

/* ---------------- Split ---------------- */

export function SplitPdf() {
  const [file, setFile] = useState<File | null>(null);
  const { thumbs, loading, error: tErr } = useThumbs(file);
  const [mode, setMode] = useState<"select" | "ranges" | "every">("select");
  const [picked, setPicked] = useState<number[]>([]);
  const [ranges, setRanges] = useState("1-2");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setPicked([]), [file]);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const { PDFDocument } = await loadPdfLib();
      const src = await PDFDocument.load(await file.arrayBuffer());
      const n = src.getPageCount();
      const make = async (idx: number[]) => {
        const out = await PDFDocument.create();
        (await out.copyPages(src, idx)).forEach((p: any) => out.addPage(p));
        return out.save();
      };
      if (mode === "every") {
        const JSZip = await loadJSZip();
        const zip = new JSZip();
        for (let i = 0; i < n; i++) zip.file(`${baseName(file)}-page-${i + 1}.pdf`, await make([i]));
        download(await zip.generateAsync({ type: "blob" }), `${baseName(file)}-pages.zip`);
      } else {
        const idx = mode === "select" ? [...picked].sort((a, b) => a - b) : parseRanges(ranges, n);
        if (!idx.length) throw new Error("none");
        download(pdfBlob(await make(idx)), `${baseName(file)}-extract.pdf`);
      }
    } catch (e) {
      setError((e as Error).message == "none" ? "Pick at least one page." : friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (!file) return <FileDrop accept="application/pdf" title="Choose a PDF file" onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <PickedFile file={file} pages={thumbs.length || undefined} onClear={() => setFile(null)} />
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["select", "Pick pages"],
            ["ranges", "Page ranges"],
            ["every", "Every page as a PDF"],
          ] as const
        ).map(([m, name]) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={mode === m ? btn : btnGhost}>
            {name}
          </button>
        ))}
      </div>
      {mode === "ranges" && (
        <label className="block max-w-md">
          <span className={label}>Pages to keep (e.g. 1-3, 5, 8-)</span>
          <input className={input} value={ranges} onChange={(e) => setRanges(e.target.value)} />
        </label>
      )}
      {mode === "select" && <Note>Click the pages you want in the new PDF ({picked.length} picked).</Note>}
      {(tErr || error) && <Note error>{tErr || error}</Note>}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
        {thumbs.map((url, i) => {
          const on = mode === "select" ? picked.includes(i) : mode === "ranges" ? parseRanges(ranges, thumbs.length).includes(i) : true;
          return (
            <button
              key={i}
              type="button"
              onClick={() => mode === "select" && setPicked((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i]))}
              className={`${thumbBox} ${on ? "border-brand-400 ring-2 ring-brand-400" : "border-white/10 opacity-60 hover:opacity-100"}`}
            >
              <img src={url} alt={`Page ${i + 1}`} className="w-full" />
              <span className="absolute bottom-1 left-1 rounded bg-slate-950/80 px-1.5 text-[11px] font-bold text-white">{i + 1}</span>
            </button>
          );
        })}
      </div>
      <Working busy={loading} text="Reading pages…" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={busy || !thumbs.length} onClick={run}>
          <Download className="h-4 w-4" /> {mode === "every" ? "Download ZIP" : "Download PDF"}
        </button>
        <Working busy={busy} text="Splitting…" />
      </div>
    </div>
  );
}

/* ---------------- Compress ---------------- */

const LEVELS = {
  low: { name: "Light", hint: "best quality", scale: 1.6, q: 0.8 },
  medium: { name: "Recommended", hint: "good quality, much smaller", scale: 1.3, q: 0.65 },
  high: { name: "Strong", hint: "smallest file", scale: 1, q: 0.45 },
} as const;

export function CompressPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useState<keyof typeof LEVELS>("medium");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => setResult(null), [file, level]);

  const run = async () => {
    if (!file) return;
    setError("");
    setResult(null);
    try {
      const [pdfjs, { PDFDocument }] = await Promise.all([loadPdfJs(), loadPdfLib()]);
      const src = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const out = await PDFDocument.create();
      const L = LEVELS[level];
      for (let i = 1; i <= src.numPages; i++) {
        setBusy(`Compressing page ${i} of ${src.numPages}…`);
        const page = await src.getPage(i);
        const vp1 = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: L.scale });
        const c = document.createElement("canvas");
        c.width = Math.ceil(vp.width);
        c.height = Math.ceil(vp.height);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", L.q));
        const img = await out.embedJpg(await blob.arrayBuffer());
        const p = out.addPage([vp1.width, vp1.height]);
        p.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
      }
      src.destroy();
      const bytes = await out.save();
      const blob = pdfBlob(bytes);
      if (blob.size >= file.size) {
        setResult({ blob: file, name: file.name });
        setError("This PDF is already well compressed — a smaller version wasn't possible. Try the Strong level.");
      } else setResult({ blob, name: `${baseName(file)}-compressed.pdf` });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy("");
    }
  };

  if (!file) return <FileDrop accept="application/pdf" title="Choose a PDF file" onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <PickedFile file={file} onClear={() => setFile(null)} />
      <div className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(LEVELS) as (keyof typeof LEVELS)[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setLevel(k)}
            className={`rounded-xl border p-4 text-left transition ${level === k ? "border-brand-400 bg-brand-600/15 ring-1 ring-brand-400" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
          >
            <p className="font-semibold text-white">{LEVELS[k].name}</p>
            <p className="text-xs text-slate-400">{LEVELS[k].hint}</p>
          </button>
        ))}
      </div>
      <Note>Pages are re-saved as images, so text in the compressed copy can&apos;t be selected. Ideal for scanned documents.</Note>
      {error && <Note error>{error}</Note>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={!!busy} onClick={run}>
          Compress PDF
        </button>
        <Working busy={!!busy} text={busy} />
      </div>
      {result && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5">
          <p className="text-white">
            {formatBytes(file.size)} → <b>{formatBytes(result.blob.size)}</b>{" "}
            {result.blob.size < file.size && <span className="text-emerald-300">(−{Math.round((1 - result.blob.size / file.size) * 100)}%)</span>}
          </p>
          <button type="button" className={btn} onClick={() => download(result.blob, result.name)}>
            <Download className="h-4 w-4" /> Download
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Rotate ---------------- */

export function RotatePdf() {
  const [file, setFile] = useState<File | null>(null);
  const { thumbs, loading, error: tErr } = useThumbs(file);
  const [rot, setRot] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setRot(thumbs.map(() => 0)), [thumbs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const turn = (i: number | "all", d: number) => setRot((v) => v.map((r, j) => (i === "all" || i === j ? (r + d + 360) % 360 : r)));

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const { PDFDocument, degrees } = await loadPdfLib();
      const doc = await PDFDocument.load(await file.arrayBuffer());
      doc.getPages().forEach((p: any, i: number) => p.setRotation(degrees((p.getRotation().angle + (rot[i] ?? 0)) % 360)));
      download(pdfBlob(await doc.save()), `${baseName(file)}-rotated.pdf`);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (!file) return <FileDrop accept="application/pdf" title="Choose a PDF file" onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <PickedFile file={file} pages={thumbs.length || undefined} onClear={() => setFile(null)} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnGhost} onClick={() => turn("all", -90)}><RotateCcw className="h-4 w-4" /> Rotate all left</button>
        <button type="button" className={btnGhost} onClick={() => turn("all", 90)}><RotateCw className="h-4 w-4" /> Rotate all right</button>
      </div>
      {(tErr || error) && <Note error>{tErr || error}</Note>}
      <div className="grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-8">
        {thumbs.map((url, i) => (
          <div key={i} className="space-y-1.5">
            <div className={`${thumbBox} grid aspect-square place-items-center border-white/10 bg-slate-100`}>
              <img src={url} alt={`Page ${i + 1}`} className="max-h-full max-w-full transition-transform" style={{ transform: `rotate(${rot[i] ?? 0}deg)` }} />
              <span className="absolute bottom-1 left-1 rounded bg-slate-950/80 px-1.5 text-[11px] font-bold text-white">{i + 1}</span>
            </div>
            <div className="flex justify-center gap-1">
              <button type="button" aria-label="Rotate left" onClick={() => turn(i, -90)} className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><RotateCcw className="h-4 w-4" /></button>
              <button type="button" aria-label="Rotate right" onClick={() => turn(i, 90)} className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><RotateCw className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
      <Working busy={loading} text="Reading pages…" />
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={busy || !thumbs.length} onClick={run}><Download className="h-4 w-4" /> Download rotated PDF</button>
        <Working busy={busy} text="Saving…" />
      </div>
    </div>
  );
}

/* ---------------- Organize ---------------- */

export function OrganizePdf() {
  const [file, setFile] = useState<File | null>(null);
  const { thumbs, loading, error: tErr } = useThumbs(file);
  const [order, setOrder] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setOrder(thumbs.map((_, i) => i)), [thumbs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (pos: number, d: number) =>
    setOrder((v) => {
      const a = [...v];
      const j = pos + d;
      if (j >= 0 && j < a.length) [a[pos], a[j]] = [a[j], a[pos]];
      return a;
    });

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const { PDFDocument } = await loadPdfLib();
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      (await out.copyPages(src, order)).forEach((p: any) => out.addPage(p));
      download(pdfBlob(await out.save()), `${baseName(file)}-organized.pdf`);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (!file) return <FileDrop accept="application/pdf" title="Choose a PDF file" onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <PickedFile file={file} pages={thumbs.length || undefined} onClear={() => setFile(null)} />
      <Note>Use the arrows to move pages and the bin to delete them. {order.length} page(s) in the new PDF.</Note>
      {(tErr || error) && <Note error>{tErr || error}</Note>}
      <div className="grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-8">
        {order.map((pi, pos) => (
          <div key={pi} className="space-y-1.5">
            <div className={`${thumbBox} border-white/10`}>
              {thumbs[pi] && <img src={thumbs[pi]} alt={`Page ${pi + 1}`} className="w-full" />}
              <span className="absolute bottom-1 left-1 rounded bg-slate-950/80 px-1.5 text-[11px] font-bold text-white">{pos + 1}</span>
            </div>
            <div className="flex justify-center gap-0.5">
              <button type="button" aria-label="Move left" onClick={() => move(pos, -1)} className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><ArrowLeft className="h-4 w-4" /></button>
              <button type="button" aria-label="Delete page" onClick={() => setOrder((v) => v.filter((x) => x !== pi))} className="rounded-lg p-1.5 text-rose-300 hover:bg-white/10"><Trash2 className="h-4 w-4" /></button>
              <button type="button" aria-label="Move right" onClick={() => move(pos, 1)} className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"><ArrowRight className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
      <Working busy={loading} text="Reading pages…" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={busy || !order.length} onClick={run}><Download className="h-4 w-4" /> Download PDF</button>
        <button type="button" className={btnGhost} onClick={() => setOrder(thumbs.map((_, i) => i))}>Reset</button>
        <Working busy={busy} text="Saving…" />
      </div>
    </div>
  );
}

/* ---------------- PDF to JPG ---------------- */

export function PdfToJpg() {
  const [file, setFile] = useState<File | null>(null);
  const [quality, setQuality] = useState<"normal" | "high">("high");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const run = async () => {
    if (!file) return;
    setError("");
    try {
      const pdfjs = await loadPdfJs();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const imgs: Blob[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        setBusy(`Converting page ${i} of ${doc.numPages}…`);
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: quality === "high" ? 2.5 : 1.5 });
        const c = document.createElement("canvas");
        c.width = Math.ceil(vp.width);
        c.height = Math.ceil(vp.height);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        imgs.push(await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.9)));
      }
      doc.destroy();
      if (imgs.length === 1) download(imgs[0], `${baseName(file)}.jpg`);
      else {
        const JSZip = await loadJSZip();
        const zip = new JSZip();
        imgs.forEach((b, i) => zip.file(`${baseName(file)}-page-${i + 1}.jpg`, b));
        download(await zip.generateAsync({ type: "blob" }), `${baseName(file)}-jpg.zip`);
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy("");
    }
  };

  if (!file) return <FileDrop accept="application/pdf" title="Choose a PDF file" onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <PickedFile file={file} onClear={() => setFile(null)} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={quality === "normal" ? btn : btnGhost} onClick={() => setQuality("normal")}>Normal quality</button>
        <button type="button" className={quality === "high" ? btn : btnGhost} onClick={() => setQuality("high")}>High quality</button>
      </div>
      {error && <Note error>{error}</Note>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={!!busy} onClick={run}><Download className="h-4 w-4" /> Convert to JPG</button>
        <Working busy={!!busy} text={busy} />
      </div>
    </div>
  );
}

/* ---------------- Page numbers ---------------- */

type Pos = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right";

export function AddPageNumbers() {
  const [file, setFile] = useState<File | null>(null);
  const [pos, setPos] = useState<Pos>("bottom-center");
  const [style, setStyle] = useState<"n" | "page-n" | "n-of-total">("n");
  const [start, setStart] = useState(1);
  const [size, setSize] = useState(11);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      pages.forEach((p: any, i: number) => {
        const n = i + start;
        const text = style === "n" ? `${n}` : style === "page-n" ? `Page ${n}` : `Page ${n} of ${pages.length + start - 1}`;
        const { width, height } = p.getSize();
        const w = font.widthOfTextAtSize(text, size);
        const m = 28;
        const x = pos.endsWith("center") ? (width - w) / 2 : pos.endsWith("right") ? width - m - w : m;
        const y = pos.startsWith("bottom") ? m - size / 3 : height - m;
        p.drawText(text, { x, y, size, font, color: rgb(0.2, 0.2, 0.25) });
      });
      download(pdfBlob(await doc.save()), `${baseName(file)}-numbered.pdf`);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (!file) return <FileDrop accept="application/pdf" title="Choose a PDF file" onFiles={(f) => setFile(f[0])} />;
  return (
    <div className={`${panel} space-y-5`}>
      <PickedFile file={file} onClear={() => setFile(null)} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          <span className={label}>Position</span>
          <select className={input} value={pos} onChange={(e) => setPos(e.target.value as Pos)}>
            <option className="bg-slate-900" value="bottom-center">Bottom centre</option>
            <option className="bg-slate-900" value="bottom-right">Bottom right</option>
            <option className="bg-slate-900" value="bottom-left">Bottom left</option>
            <option className="bg-slate-900" value="top-center">Top centre</option>
            <option className="bg-slate-900" value="top-right">Top right</option>
          </select>
        </label>
        <label>
          <span className={label}>Style</span>
          <select className={input} value={style} onChange={(e) => setStyle(e.target.value as typeof style)}>
            <option className="bg-slate-900" value="n">1, 2, 3</option>
            <option className="bg-slate-900" value="page-n">Page 1</option>
            <option className="bg-slate-900" value="n-of-total">Page 1 of 10</option>
          </select>
        </label>
        <label>
          <span className={label}>Start at</span>
          <input type="number" min={0} className={input} value={start} onChange={(e) => setStart(Math.max(0, +e.target.value || 0))} />
        </label>
        <label>
          <span className={label}>Text size</span>
          <input type="number" min={6} max={36} className={input} value={size} onChange={(e) => setSize(Math.min(36, Math.max(6, +e.target.value || 11)))} />
        </label>
      </div>
      {error && <Note error>{error}</Note>}
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={busy} onClick={run}><Download className="h-4 w-4" /> Add page numbers</button>
        <Working busy={busy} text="Saving…" />
      </div>
    </div>
  );
}

/* ---------------- Watermark ---------------- */

export function WatermarkPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("CONFIDENTIAL");
  const [color, setColor] = useState("#e11d48");
  const [opacity, setOpacity] = useState(25);
  const [size, setSize] = useState(60);
  const [diagonal, setDiagonal] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    if (!file || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const { PDFDocument, StandardFonts, rgb, degrees } = await loadPdfLib();
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const hex = color.replace("#", "");
      const c = rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
      // the standard font only has Latin characters
      const t = text.replace(/[^\x20-\x7E]/g, "").trim() || "SKILLTEK";
      doc.getPages().forEach((p: any) => {
        const { width, height } = p.getSize();
        const w = font.widthOfTextAtSize(t, size);
        const a = diagonal ? Math.atan2(height, width) : 0;
        const x = width / 2 - (Math.cos(a) * w) / 2 + (Math.sin(a) * size) / 3;
        const y = height / 2 - (Math.sin(a) * w) / 2 - (Math.cos(a) * size) / 3;
        p.drawText(t, { x, y, size, font, color: c, opacity: opacity / 100, rotate: degrees((a * 180) / Math.PI) });
      });
      download(pdfBlob(await doc.save()), `${baseName(file)}-watermarked.pdf`);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (!file) return <FileDrop accept="application/pdf" title="Choose a PDF file" onFiles={(f) => setFile(f[0])} />;
  return (
    <div className={`${panel} space-y-5`}>
      <PickedFile file={file} onClear={() => setFile(null)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className={label}>Watermark text (English letters)</span>
          <input className={input} value={text} maxLength={60} onChange={(e) => setText(e.target.value)} />
        </label>
        <label>
          <span className={label}>Colour</span>
          <input type="color" className="h-[42px] w-full cursor-pointer rounded-lg border border-white/15 bg-white/5 p-1" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
        <label>
          <span className={label}>Transparency: {opacity}%</span>
          <input type="range" min={5} max={90} value={opacity} onChange={(e) => setOpacity(+e.target.value)} className="w-full accent-indigo-500" />
        </label>
        <label>
          <span className={label}>Size: {size}</span>
          <input type="range" min={16} max={140} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-indigo-500" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input type="checkbox" checked={diagonal} onChange={(e) => setDiagonal(e.target.checked)} className="h-4 w-4 accent-indigo-500" /> Diagonal across the page
      </label>
      {error && <Note error>{error}</Note>}
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={busy || !text.trim()} onClick={run}><Download className="h-4 w-4" /> Add watermark</button>
        <Working busy={busy} text="Saving…" />
      </div>
    </div>
  );
}
