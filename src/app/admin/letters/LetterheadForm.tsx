"use client";

import { useRef, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { saveLetterhead } from "./actions";

/** A photo or picture becomes a JPG that is sharp enough for A4 paper. */
async function toJpg(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (let tall = 2600; ; tall = Math.round(tall * 0.8)) {
      const k = Math.min(1, tall / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * k);
      canvas.height = Math.round(img.naturalHeight * k);
      const g = canvas.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
      if (!blob) throw new Error("no picture");
      if (blob.size < 3_800_000 || tall < 900) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function LetterheadForm({ own }: { own: { fileName: string; useOwn: boolean; topCm: number; bottomCm: number } | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [mine, setMine] = useState(own?.useOwn ?? false);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");

  async function pick(file: File | undefined) {
    setProblem("");
    setName("");
    if (!file || !input.current) return;
    const stop = (text: string) => { input.current!.value = ""; setProblem(text); };
    if (/\.docx?$/i.test(file.name)) return stop("This is a Word file. In Word press File, Save As, choose PDF, and then choose that file here.");
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      if (file.size > 4_000_000) return stop("This file is too big. It can have 4 MB at most.");
    } else {
      try {
        const list = new DataTransfer();
        list.items.add(await toJpg(file));
        input.current.files = list.files;
      } catch { return stop("This file could not be opened. Please choose a PDF, JPG or PNG file."); }
    }
    setName(file.name);
    setMine(true);
  }

  const choice = "cursor-pointer rounded-lg border border-slate-300 px-4 py-3 transition-colors hover:border-brand-600 has-checked:border-brand-600 has-checked:bg-brand-50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600";
  return (
    <form action={saveLetterhead} className="grid gap-5">
      <fieldset>
        <legend className="mb-1.5 font-semibold text-slate-800">Which letterhead</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={choice}><input type="radio" name="useOwn" value="no" checked={!mine} onChange={() => setMine(false)} className="sr-only" /><span className="block font-semibold text-slate-900">The ready design</span><span className="block text-base text-slate-600">With your logo, colour, phone and address from Settings</span></label>
          <label className={choice}><input type="radio" name="useOwn" value="yes" checked={mine} onChange={() => setMine(true)} className="sr-only" /><span className="block font-semibold text-slate-900">Your own letterhead</span><span className="block text-base text-slate-600">{own ? own.fileName || "The file you uploaded" : "Upload the one you have already"}</span></label>
        </div>
      </fieldset>
      {/* Hidden, not removed, so a chosen file stays chosen. */}
      <div hidden={!mine} className="grid gap-5">
        <label className="block">
          <span className="font-semibold text-slate-800">{own ? "Choose another file" : "Your letterhead file"}</span>
          <input ref={input} name="file" type="file" accept=".pdf,application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files?.[0])} className="mt-1.5 block w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-2 text-base text-slate-600 file:mr-3 file:min-h-10 file:rounded-md file:border-0 file:bg-brand-600 file:px-4 file:font-semibold file:text-white" />
          <span className="mt-1 block text-base text-slate-600">One empty page as PDF, JPG or PNG. The letter is written on it.</span>
        </label>
        {problem && <p role="alert" className="text-rose-700">{problem}</p>}
        {name && <p role="status" className="font-semibold text-emerald-700">{name} is ready. Press Save.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Empty space at the top (cm)" hint="Where your logo and address are"><Input name="topCm" type="number" min={1} max={15} step={0.5} defaultValue={own?.topCm ?? 5} /></Field>
          <Field label="Empty space at the bottom (cm)" hint="Where the last line of your design is"><Input name="bottomCm" type="number" min={1} max={10} step={0.5} defaultValue={own?.bottomCm ?? 3} /></Field>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save</Button>
        <a href="/api/letter/sample/pdf?design=ours" target="_blank" rel="noreferrer" className="btn-row min-h-11 px-4">See the ready design</a>
        {own && <a href="/api/letter/sample/pdf" target="_blank" rel="noreferrer" className="btn-row min-h-11 px-4">See the saved letterhead</a>}
      </div>
    </form>
  );
}
