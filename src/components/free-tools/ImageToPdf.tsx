"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { ArrowLeft, ArrowRight, Download, Loader2, X } from "lucide-react";
import { FileDrop, Note } from "./FileDrop";
import { download, loadPdfLib, pdfBlob } from "./lib";
import { btn, btnGhost, input, label } from "./ui";

type Item = { id: string; file: File; url: string };
const SIZES = { a4: [595.28, 841.89], letter: [612, 792], fit: [0, 0] } as const;
const MARGINS = { none: 0, small: 20, big: 48 } as const;

/** JPG and PNG are embedded as they are; other formats (WebP, GIF…) are converted to JPG first */
async function asEmbeddable(file: File): Promise<{ bytes: ArrayBuffer; png: boolean }> {
  if (file.type === "image/jpeg" || file.type === "image/png") return { bytes: await file.arrayBuffer(), png: file.type === "image/png" };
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
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.92));
  return { bytes: await blob.arrayBuffer(), png: false };
}

export function ImageToPdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [size, setSize] = useState<keyof typeof SIZES>("a4");
  const [orient, setOrient] = useState<"auto" | "portrait" | "landscape">("auto");
  const [margin, setMargin] = useState<keyof typeof MARGINS>("small");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = (files: File[]) =>
    setItems((v) =>
      [...v, ...files.filter((f) => f.type.startsWith("image/")).map((file) => ({ id: Math.random().toString(36), file, url: URL.createObjectURL(file) }))].slice(0, 60),
    );
  const move = (i: number, d: number) =>
    setItems((v) => {
      const a = [...v];
      const j = i + d;
      if (j >= 0 && j < a.length) [a[i], a[j]] = [a[j], a[i]];
      return a;
    });

  const make = async () => {
    setBusy(true);
    setError("");
    try {
      const { PDFDocument } = await loadPdfLib();
      const doc = await PDFDocument.create();
      for (const it of items) {
        const { bytes, png } = await asEmbeddable(it.file);
        const img = png ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const m = MARGINS[margin];
        let [pw, ph]: number[] = size === "fit" ? [img.width + 2 * m, img.height + 2 * m] : [...SIZES[size]];
        const landscape = orient === "landscape" || (orient === "auto" && img.width > img.height);
        if (size !== "fit" && landscape) [pw, ph] = [ph, pw];
        const s = Math.min((pw - 2 * m) / img.width, (ph - 2 * m) / img.height);
        const w = img.width * s,
          h = img.height * s;
        doc.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
      download(pdfBlob(await doc.save()), "skilltek-images.pdf");
    } catch {
      setError("One of the images couldn't be read. Please remove it and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <FileDrop accept="image/*" multiple compact={items.length > 0} title={items.length ? "Add more images" : "Choose JPG or PNG images"} onFiles={add} />

      {items.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <label>
              <span className={label}>Page size</span>
              <select className={input} value={size} onChange={(e) => setSize(e.target.value as keyof typeof SIZES)}>
                <option className="bg-slate-900" value="a4">A4</option>
                <option className="bg-slate-900" value="letter">Letter</option>
                <option className="bg-slate-900" value="fit">Same as image</option>
              </select>
            </label>
            <label>
              <span className={label}>Orientation</span>
              <select className={input} value={orient} disabled={size === "fit"} onChange={(e) => setOrient(e.target.value as typeof orient)}>
                <option className="bg-slate-900" value="auto">Automatic</option>
                <option className="bg-slate-900" value="portrait">Portrait</option>
                <option className="bg-slate-900" value="landscape">Landscape</option>
              </select>
            </label>
            <label>
              <span className={label}>Margin</span>
              <select className={input} value={margin} onChange={(e) => setMargin(e.target.value as keyof typeof MARGINS)}>
                <option className="bg-slate-900" value="none">No margin</option>
                <option className="bg-slate-900" value="small">Small</option>
                <option className="bg-slate-900" value="big">Big</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {items.map((it, i) => (
              <div key={it.id} className="relative overflow-hidden rounded-xl border border-white/10 bg-white">
                <img src={it.url} alt="" className="aspect-[1/1.414] w-full object-contain" />
                <span className="absolute left-2 top-2 rounded-md bg-slate-950/80 px-2 py-0.5 text-xs font-bold text-white">{i + 1}</span>
                <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-slate-950/80 p-1.5">
                  <button type="button" aria-label="Move earlier" className="rounded p-1 text-white hover:bg-white/10" onClick={() => move(i, -1)}><ArrowLeft className="h-4 w-4" /></button>
                  <button type="button" aria-label="Move later" className="rounded p-1 text-white hover:bg-white/10" onClick={() => move(i, 1)}><ArrowRight className="h-4 w-4" /></button>
                  <button type="button" aria-label="Remove" className="rounded p-1 text-rose-300 hover:bg-white/10" onClick={() => setItems((v) => v.filter((x) => x.id !== it.id))}><X className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {error && <Note error>{error}</Note>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn} disabled={!items.length || busy} onClick={make}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? "Making PDF…" : `Convert to PDF${items.length ? ` (${items.length} page${items.length > 1 ? "s" : ""})` : ""}`}
        </button>
        {items.length > 0 && (
          <button type="button" className={btnGhost} onClick={() => setItems([])}>Clear all</button>
        )}
      </div>
    </div>
  );
}
