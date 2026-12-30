"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { MoreMenu } from "@/components/more-menu";
import { Alert, Card, Input } from "@/components/ui";
import { deletePhoto, savePhotos } from "../actions";

type Row = { id: string; name: string; roll: string; course: string; photo: string | null };

/** Cuts a picture to the shape of a card photo, a little above the middle, where the face is. */
async function toPhoto(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const W = 360, H = 448, k = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = W / k, h = H / k, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = "high"; g.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) * 0.25, w, h, 0, 0, W, H);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.86)); if (!blob) throw new Error("no picture");
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally { URL.revokeObjectURL(url); }
}
const plain = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function Photos({ students }: { students: Row[] }) {
  const router = useRouter();
  const [find, setFind] = useState(""), [missing, setMissing] = useState(false), [busy, setBusy] = useState(""), [note, setNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const q = find.trim().toLowerCase(), list = students.filter((s) => (!missing || !s.photo) && (!q || `${s.name} ${s.roll}`.toLowerCase().includes(q))), none = students.filter((s) => !s.photo).length;

  async function send(pairs: { id: string; file: File }[], unknown: string[]) {
    let done = 0; const bad: string[] = []; setNote(null);
    try {
      for (let i = 0; i < pairs.length; i += 10) {
        setBusy(pairs.length > 1 ? `Saving ${Math.min(i + 10, pairs.length)} of ${pairs.length}` : "Saving");
        const f = new FormData();
        for (const p of pairs.slice(i, i + 10)) try { const j = await toPhoto(p.file); f.append("student", p.id); f.append("photo", j); done++; } catch { bad.push(p.file.name); }
        if (f.has("student")) { const r = await savePhotos(f); if (r?.error) throw new Error(r.error); }
      }
      const left = [...bad.map((n) => `${n} could not be opened`), ...(unknown.length ? [`No student has this roll number: ${unknown.slice(0, 8).join(", ")}${unknown.length > 8 ? ` and ${unknown.length - 8} more` : ""}`] : [])];
      setNote({ tone: done ? "success" : "error", text: [done ? `${done} ${done === 1 ? "photo" : "photos"} saved.` : "No photo saved.", ...left.map((l) => `${l}.`)].join(" ") });
    } catch (e) { setNote({ tone: "error", text: e instanceof Error && e.message.length < 120 ? e.message : "The photos could not be saved. Please try again." }); }
    setBusy(""); router.refresh();
  }
  function many(files: File[]) {
    const byRoll = new Map(students.map((s) => [plain(s.roll), s.id])), pairs: { id: string; file: File }[] = [], unknown: string[] = [];
    for (const file of files) { const name = file.name.replace(/\.[^.]+$/, ""), id = byRoll.get(plain(name)); if (id) pairs.push({ id, file }); else unknown.push(name); }
    void send(pairs, unknown);
  }

  return (
    <div aria-busy={Boolean(busy)}>
      {note && <Alert tone={note.tone}>{note.text}</Alert>}
      <Card className="mb-4 flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0 flex-1 basis-72"><h2 className="text-lg font-semibold text-slate-900">Add many photos together</h2><p className="text-slate-600">Name each picture with the roll number, for example {students[0]?.roll ? `${students[0].roll.replace(/\//g, "-")}.jpg` : "1001.jpg"}. Then choose all of them.</p></div>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-brand-600 px-4 font-semibold text-white transition-colors focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brand-600 hover:bg-brand-700">{busy || "Choose photos"}<input type="file" accept="image/*" multiple disabled={Boolean(busy)} className="sr-only" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) many(f); }} /></label>
      </Card>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="w-full max-w-sm"><Input type="search" aria-label="Search a student" placeholder="Name or roll number" value={find} onChange={(e) => setFind(e.target.value)} /></div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={missing} onChange={(e) => setMissing(e.target.checked)} className="h-5 w-5 accent-brand-600" />Only without photo ({none})</label>
      </div>
      <Card>
        <ul className="divide-y divide-slate-200">
          {list.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 [contain-intrinsic-size:auto_88px] [content-visibility:auto]">
              {s.photo ? <img src={s.photo} alt="" loading="lazy" className="h-16 w-[52px] rounded border border-slate-200 object-cover" /> : <span className="grid h-16 w-[52px] place-items-center rounded border border-dashed border-slate-400 text-center text-xs text-slate-500">No photo</span>}
              <span className="min-w-0 flex-1 basis-40"><span className="block font-medium text-slate-900">{s.name}</span><span className="block text-[15px] text-slate-500">{s.roll}{s.course && `, ${s.course}`}</span></span>
              <span className="flex items-center gap-2">
                <label className="btn-row cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-brand-600">{s.photo ? "Change photo" : "Add photo"}<input type="file" accept="image/*" disabled={Boolean(busy)} aria-label={`Photo of ${s.name}`} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void send([{ id: s.id, file: f }], []); }} /></label>
                {s.photo && <MoreMenu compact title={`More for the photo of ${s.name}`}><ConfirmDelete action={deletePhoto} triggerClassName="danger" message={`Delete the photo of ${s.name}?`} fields={<input type="hidden" name="id" value={s.id} />}><Trash2 aria-hidden="true" /> Delete photo</ConfirmDelete></MoreMenu>}
              </span>
            </li>
          ))}
          {!list.length && <li className="px-5 py-10 text-center text-slate-500">No student found.</li>}
        </ul>
      </Card>
    </div>
  );
}
