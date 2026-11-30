"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { Download, Upload } from "lucide-react";
import { btn, formatBytes, input, label, panel } from "./ui";

type Out = { url: string; size: number; w: number; h: number; name: string };

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = URL.createObjectURL(file);
  });
}

export function ImageCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [quality, setQuality] = useState(75);
  const [maxW, setMaxW] = useState(1600);
  const [format, setFormat] = useState<"image/jpeg" | "image/webp" | "image/png">("image/jpeg");
  const [out, setOut] = useState<Out | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    loadImage(file)
      .then((i) => !cancelled && setImg(i))
      .catch(() => setError("That file couldn't be opened as an image."));
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    if (!img || !file) return;
    const k = Math.min(1, maxW / img.naturalWidth);
    const w = Math.round(img.naturalWidth * k),
      h = Math.round(img.naturalHeight * k);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    if (format === "image/jpeg") {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    let url = "";
    c.toBlob(
      (b) => {
        if (!b) return;
        url = URL.createObjectURL(b);
        const ext = format.split("/")[1].replace("jpeg", "jpg");
        setOut((prev) => {
          if (prev) URL.revokeObjectURL(prev.url);
          return { url, size: b.size, w, h, name: `${file.name.replace(/\.[^.]+$/, "")}-skilltek.${ext}` };
        });
      },
      format,
      quality / 100,
    );
  }, [img, file, quality, maxW, format]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className={`${panel} space-y-5`}>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-white/[0.02] px-4 py-10 text-center transition hover:border-brand-400">
          <Upload className="h-8 w-8 text-brand-300" />
          <span className="mt-3 font-semibold text-white">{file ? file.name : "Choose an image"}</span>
          <span className="mt-1 text-xs text-slate-400">
            {file ? formatBytes(file.size) : "JPG, PNG or WebP · stays on your device"}
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              setError("");
              setOut(null);
              setImg(null);
              setFile(e.target.files?.[0] ?? null);
            }}
          />
        </label>
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <div>
          <span className={label}>Quality: {quality}%</span>
          <input
            type="range"
            min={30}
            max={95}
            value={quality}
            disabled={format === "image/png"}
            onChange={(e) => setQuality(+e.target.value)}
            className="w-full accent-indigo-500"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={label}>Max width (px)</span>
            <select className={input} value={maxW} onChange={(e) => setMaxW(+e.target.value)}>
              {[600, 800, 1080, 1280, 1600, 1920, 2560, 4096].map((v) => (
                <option key={v} value={v} className="bg-slate-900">
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={label}>Format</span>
            <select className={input} value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
              <option value="image/jpeg" className="bg-slate-900">JPG</option>
              <option value="image/webp" className="bg-slate-900">WebP</option>
              <option value="image/png" className="bg-slate-900">PNG</option>
            </select>
          </label>
        </div>
      </div>

      <div className={`${panel} flex flex-col`}>
        {out ? (
          <>
            <img src={out.url} alt="Compressed preview" className="max-h-80 w-full rounded-lg object-contain" />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-slate-300">
                {out.w} × {out.h}px · <b className="text-white">{formatBytes(out.size)}</b>
                {file && out.size < file.size && (
                  <span className="ml-2 text-emerald-300">−{Math.round((1 - out.size / file.size) * 100)}%</span>
                )}
              </p>
              <a href={out.url} download={out.name} className={btn}>
                <Download className="h-4 w-4" /> Download
              </a>
            </div>
          </>
        ) : (
          <p className="m-auto py-16 text-center text-sm text-slate-500">Your compressed image will appear here.</p>
        )}
      </div>
    </div>
  );
}
