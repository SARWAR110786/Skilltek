"use client";

import { useState } from "react";
import { Upload } from "lucide-react";

/** A big drop zone / file picker */
export function FileDrop({
  accept,
  multiple,
  onFiles,
  title,
  hint,
  compact,
}: {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  title: string;
  hint?: string;
  compact?: boolean;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
      className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition ${
        compact ? "px-4 py-5" : "px-4 py-16"
      } ${over ? "border-brand-400 bg-brand-500/10" : "border-brand-300 bg-brand-50 hover:border-brand-600 hover:bg-brand-100"}`}
    >
      <span className={`grid place-items-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-[0_14px_30px_-10px_rgb(10_95_224/0.8)] transition-transform duration-300 group-hover:-translate-y-1 ${compact ? "h-10 w-10" : "h-18 w-18"}`}>
        <Upload className={compact ? "h-5 w-5" : "h-7 w-7"} />
      </span>
      <span className={`mt-3 font-semibold text-slate-900 ${compact ? "text-lg" : "font-display text-2xl"}`}>{title}</span>
      <span className="mt-1.5 text-base text-slate-700">{hint ?? "or drop files here. Stays on your device"}</span>
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}

/** A status / error line */
export function Note({ error, children }: { error?: boolean; children: React.ReactNode }) {
  return <p className={`text-base ${error ? "text-rose-700" : "text-slate-600"}`}>{children}</p>;
}
