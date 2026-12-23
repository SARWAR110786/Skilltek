"use client";

/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { Download, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { FileDrop, Note } from "./FileDrop";
import { baseName, download, loadTransformers } from "./lib";
import { btn, btnGhost, panel } from "./ui";

// MODNet (Apache-2.0): portrait matting that runs in the browser with Transformers.js
const MODEL = "Xenova/modnet";
let modelPromise: Promise<{ model: any; processor: any; RawImage: any }> | null = null;

function loadModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      const { AutoModel, AutoProcessor, RawImage, env } = await loadTransformers();
      env.allowLocalModels = false;
      const gpu = typeof navigator !== "undefined" && "gpu" in navigator;
      let model;
      try {
        model = await AutoModel.from_pretrained(MODEL, { device: gpu ? "webgpu" : "wasm", dtype: "fp32" });
      } catch {
        model = await AutoModel.from_pretrained(MODEL, { device: "wasm", dtype: "fp32" });
      }
      const processor = await AutoProcessor.from_pretrained(MODEL);
      return { model, processor, RawImage };
    })().catch((e) => {
      modelPromise = null;
      throw e;
    });
  }
  return modelPromise;
}

const BACKGROUNDS = [
  { id: "none", name: "Transparent", css: "" },
  { id: "#ffffff", name: "White", css: "#ffffff" },
  { id: "#1d4ed8", name: "Blue", css: "#1d4ed8" },
  { id: "#dbeafe", name: "Light blue", css: "#dbeafe" },
  { id: "#ef4444", name: "Red", css: "#ef4444" },
] as const;

const checker = {
  backgroundImage:
    "linear-gradient(45deg,#cbd5e1 25%,transparent 25%),linear-gradient(-45deg,#cbd5e1 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#cbd5e1 75%),linear-gradient(-45deg,transparent 75%,#cbd5e1 75%)",
  backgroundSize: "20px 20px",
  backgroundPosition: "0 0,0 10px,10px -10px,-10px 0",
  backgroundColor: "#f1f5f9",
};

export function BackgroundRemover() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [cut, setCut] = useState<HTMLCanvasElement | null>(null);
  const [bg, setBg] = useState<string>("none");
  const [custom, setCustom] = useState("#22c55e");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const preview = useRef<HTMLCanvasElement>(null);

  // cut the subject out as soon as a photo is chosen
  useEffect(() => {
    if (!file) return;
    let live = true;
    const url = URL.createObjectURL(file);
    setSrc(url);
    setCut(null);
    setError("");
    (async () => {
      try {
        setStatus("Loading the AI model (first time only, about 25 MB)…");
        const { model, processor, RawImage } = await loadModel();
        if (!live) return;
        setStatus("Removing the background…");
        const image = await RawImage.fromURL(url);
        const { pixel_values } = await processor(image);
        const { output } = await model({ input: pixel_values });
        const mask = await RawImage.fromTensor(output[0].mul(255).to("uint8")).resize(image.width, image.height);
        const c = document.createElement("canvas");
        c.width = image.width;
        c.height = image.height;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(image.toCanvas(), 0, 0);
        const px = ctx.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < mask.data.length; i++) px.data[4 * i + 3] = mask.data[i];
        ctx.putImageData(px, 0, 0);
        if (live) setCut(c);
      } catch (e) {
        console.error(e);
        if (live) setError("Sorry, the background couldn't be removed here. Please try another photo or a different browser (Chrome works best).");
      } finally {
        if (live) setStatus("");
      }
    })();
    return () => {
      live = false;
    };
  }, [file]);

  const color = bg === "custom" ? custom : bg;

  // draw the result on the chosen background
  useEffect(() => {
    const p = preview.current;
    if (!p || !cut) return;
    p.width = cut.width;
    p.height = cut.height;
    const ctx = p.getContext("2d")!;
    ctx.clearRect(0, 0, p.width, p.height);
    if (color !== "none") {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, p.width, p.height);
    }
    ctx.drawImage(cut, 0, 0);
  }, [cut, color]);

  const save = () => {
    const p = preview.current;
    if (!p || !file) return;
    const jpg = color !== "none";
    p.toBlob((b) => b && download(b, `${baseName(file)}-no-bg.${jpg ? "jpg" : "png"}`), jpg ? "image/jpeg" : "image/png", 0.95);
  };

  if (!file)
    return (
      <div className="space-y-4">
        <FileDrop accept="image/*" title="Choose a photo" hint="Works best on photos of people. Stays on your device" onFiles={(f) => setFile(f[0])} />
        <Note>
          <Sparkles className="mr-1 inline h-4 w-4 text-brand-600" />
          AI runs right in your browser, your photo is never uploaded. Then pick a white or blue background for passport, CNIC and job-form photos.
        </Note>
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className={panel}>
          <p className="mb-3 text-base font-semibold text-slate-700">Original</p>
          <img src={src} alt="Original" className="mx-auto max-h-[420px] rounded-lg object-contain" />
        </div>
        <div className={panel}>
          <p className="mb-3 text-base font-semibold text-slate-700">Background removed</p>
          <div className="grid min-h-[260px] place-items-center overflow-hidden rounded-lg" style={color === "none" ? checker : undefined}>
            {cut ? (
              <canvas ref={preview} className="max-h-[420px] max-w-full object-contain" />
            ) : status ? (
              <span className="flex flex-col items-center gap-3 p-8 text-center text-base text-slate-600">
                <Loader2 className="h-8 w-8 animate-spin text-brand-500" /> {status}
              </span>
            ) : (
              <span className="p-8 text-base text-slate-600">—</span>
            )}
          </div>
        </div>
      </div>

      {error && <Note error>{error}</Note>}

      {cut && (
        <div className={`${panel} space-y-4`}>
          <p className="text-base font-semibold text-slate-700">Background</p>
          <div className="flex flex-wrap items-center gap-2">
            {BACKGROUNDS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBg(b.id)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-base text-slate-900 transition ${bg === b.id ? "border-brand-400 bg-brand-600/20" : "border-slate-300 bg-white hover:border-slate-300"}`}
              >
                <span className="h-5 w-5 rounded border border-slate-300" style={b.css ? { background: b.css } : checker} />
                {b.name}
              </button>
            ))}
            <label className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-base text-slate-900 ${bg === "custom" ? "border-brand-400 bg-brand-600/20" : "border-slate-300 bg-white"}`}>
              <input type="color" value={custom} onChange={(e) => { setCustom(e.target.value); setBg("custom"); }} className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0" />
              Custom
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={btn} onClick={save}><Download className="h-4 w-4" /> Download {color === "none" ? "PNG" : "JPG"}</button>
            <button type="button" className={btnGhost} onClick={() => setFile(null)}><RotateCcw className="h-4 w-4" /> New photo</button>
          </div>
        </div>
      )}
      {!cut && !status && (
        <button type="button" className={btnGhost} onClick={() => setFile(null)}><RotateCcw className="h-4 w-4" /> Choose another photo</button>
      )}
    </div>
  );
}
