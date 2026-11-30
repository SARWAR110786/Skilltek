"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { ArrowDown, ArrowUp, Download, FilePlus2, Loader2, X } from "lucide-react";
import { btn, btnGhost, panel } from "./ui";

type Item = { id: string; file: File; url: string };

const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 24;

/** Draws an image file to JPEG bytes (max 2000 px) */
async function toJpeg(file: File): Promise<{ bytes: Uint8Array; w: number; h: number }> {
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = URL.createObjectURL(file);
  });
  const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k),
    h = Math.round(img.naturalHeight * k);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(img.src);
  const blob = await new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail()), "image/jpeg", 0.88));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
}

/** A minimal PDF: one A4 page per JPEG, each image fitted inside the margins */
function buildPdf(images: { bytes: Uint8Array; w: number; h: number }[]) {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const push = (p: Uint8Array | string) => {
    const b = typeof p === "string" ? enc.encode(p) : p;
    parts.push(b);
    pos += b.length;
  };
  const obj = (n: number, body: () => void) => {
    offsets[n] = pos;
    push(`${n} 0 obj\n`);
    body();
    push("\nendobj\n");
  };

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const pageIds = images.map((_, i) => 3 + i * 3);
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${images.length} >>`));
  images.forEach((im, i) => {
    const page = 3 + i * 3,
      content = page + 1,
      image = page + 2;
    const s = Math.min((A4.w - 2 * MARGIN) / im.w, (A4.h - 2 * MARGIN) / im.h);
    const dw = im.w * s,
      dh = im.h * s,
      x = (A4.w - dw) / 2,
      y = (A4.h - dh) / 2;
    const stream = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${i} Do Q`;
    obj(page, () =>
      push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /Im${i} ${image} 0 R >> >> /Contents ${content} 0 R >>`,
      ),
    );
    obj(content, () => push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`));
    obj(image, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`,
      );
      push(im.bytes);
      push("\nendstream");
    });
  });
  const count = 3 + images.length * 3;
  const xref = pos;
  let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let n = 1; n < count; n++) table += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

export function ImageToPdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = (files: FileList | null) => {
    if (!files) return;
    setError("");
    const next = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ id: `${file.name}-${Math.random()}`, file, url: URL.createObjectURL(file) }));
    setItems((v) => [...v, ...next].slice(0, 40));
  };
  const move = (i: number, d: number) =>
    setItems((v) => {
      const a = [...v];
      const j = i + d;
      if (j < 0 || j >= a.length) return a;
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });

  const make = async () => {
    setBusy(true);
    setError("");
    try {
      const images = [];
      for (const it of items) images.push(await toJpeg(it.file));
      const blob = buildPdf(images);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "skilltek-document.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      setError("One of the images couldn't be read. Please remove it and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className={panel}>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-white/[0.02] px-4 py-8 text-center transition hover:border-brand-400">
          <FilePlus2 className="h-8 w-8 text-brand-300" />
          <span className="mt-3 font-semibold text-white">Add photos or scans</span>
          <span className="mt-1 text-xs text-slate-400">Up to 40 images · each becomes one A4 page · stays on your device</span>
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
        </label>
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((it, i) => (
            <div key={it.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-white">
              <img src={it.url} alt="" className="aspect-[1/1.414] w-full object-contain" />
              <span className="absolute left-2 top-2 rounded-md bg-slate-950/80 px-2 py-0.5 text-xs font-bold text-white">{i + 1}</span>
              <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-slate-950/80 p-1.5">
                <button type="button" aria-label="Move earlier" className="rounded p-1 text-white hover:bg-white/10" onClick={() => move(i, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Move later" className="rounded p-1 text-white hover:bg-white/10" onClick={() => move(i, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Remove"
                  className="rounded p-1 text-rose-300 hover:bg-white/10"
                  onClick={() => setItems((v) => v.filter((x) => x.id !== it.id))}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-sm text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className={btn} disabled={!items.length || busy} onClick={make}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? "Making PDF…" : `Download PDF${items.length ? ` (${items.length} page${items.length > 1 ? "s" : ""})` : ""}`}
        </button>
        {items.length > 0 && (
          <button type="button" className={btnGhost} onClick={() => setItems([])}>
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}
