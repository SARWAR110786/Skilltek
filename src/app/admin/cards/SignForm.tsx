"use client";

import { useRef, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { saveSign } from "./actions";

/** A photo of a signature on white paper becomes dark ink on nothing, cut to its size. */
async function toInk(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true })!;
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    g.drawImage(img, 0, 0, c.width, c.height);
    const p = g.getImageData(0, 0, c.width, c.height), d = p.data; let light = 0, seen = 0;
    for (let i = 0; i < d.length; i += 40) if (d[i + 3] > 200) { light += (d[i] + d[i + 1] + d[i + 2]) / 3; seen++; }
    const paper = seen > d.length / 80 ? light / seen : 255; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] + d[i + 1] + d[i + 2]) / 3, a = Math.max(0, Math.min(1, (paper * 0.82 - v) / (paper * 0.3))) * (d[i + 3] / 255);
      d[i + 3] = Math.round(a * 255);
      if (a > 0.35) { const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    if (x1 - x0 < 10 || y1 - y0 < 4) throw new Error("no signature");
    g.putImageData(p, 0, 0);
    const o = document.createElement("canvas"), m = 4, w = x1 - x0 + 1, h = y1 - y0 + 1, z = Math.min(1, 500 / w); o.width = Math.round(w * z) + m * 2; o.height = Math.round(h * z) + m * 2;
    o.getContext("2d")!.drawImage(c, x0, y0, w, h, m, m, w * z, h * z);
    const blob = await new Promise<Blob | null>((r) => o.toBlob(r, "image/png")); if (!blob) throw new Error("no picture");
    return new File([blob], "signature.png", { type: "image/png" });
  } finally { URL.revokeObjectURL(url); }
}

export function SignForm({ sign, page, kind }: { sign: { id: string; name: string; job: string; picture: boolean } | null; page: string; kind: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(sign?.picture ? `/api/cards/sign?v=${sign.id}` : null), [gone, setGone] = useState(false), [problem, setProblem] = useState(false);
  const pick = async (file?: File) => {
    if (!file || !input.current) return;
    try { const png = await toInk(file), l = new DataTransfer(); l.items.add(png); input.current.files = l.files; setShown(URL.createObjectURL(png)); setGone(false); setProblem(false); } catch { input.current.value = ""; setProblem(true); }
  };
  return (
    <form action={saveSign} className="space-y-5">
      <input type="hidden" name="page" value={page} /><input type="hidden" name="kind" value={kind} /><input type="hidden" name="remove" value={gone ? "yes" : ""} />
      <Field label="Name"><Input name="name" defaultValue={sign?.name} maxLength={60} placeholder="Who signs" required /></Field>
      <Field label="Position"><Input name="job" defaultValue={sign?.job} maxLength={60} placeholder="Principal" /></Field>
      <div>
        <p className="mb-1.5 font-semibold text-slate-800">Signature picture</p>
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid h-24 w-52 place-items-center rounded-lg border border-slate-300 bg-white p-2">{shown ? <img src={shown} alt="Signature" className="max-h-full max-w-full object-contain" /> : <span className="text-slate-500">Sign by hand</span>}</span>
          <label className="btn-row min-h-11 cursor-pointer px-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brand-600">{shown ? "Change" : "Choose a picture"}<input ref={input} name="file" type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>
          {shown && <button type="button" className="btn-row min-h-11 px-4" onClick={() => { setShown(null); setGone(true); if (input.current) input.current.value = ""; }}>Remove</button>}
        </div>
        <p className="mt-2 text-slate-500">Sign on white paper and take a photo. The white paper is removed for you.</p>
        {problem && <p role="alert" className="mt-2 text-rose-700">No signature was found in this picture. Use dark ink on white paper.</p>}
      </div>
      <Button type="submit">Save signature</Button>
    </form>
  );
}
