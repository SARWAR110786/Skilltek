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
      className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition ${
        compact ? "px-4 py-5" : "px-4 py-14"
      } ${over ? "border-brand-400 bg-brand-500/10" : "border-white/15 bg-white/[0.02] hover:border-brand-400 hover:bg-white/[0.04]"}`}
    >
      <span className={`grid place-items-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 ${compact ? "h-10 w-10" : "h-14 w-14"}`}>
        <Upload className={compact ? "h-5 w-5" : "h-7 w-7"} />
      </span>
      <span className={`mt-3 font-semibold text-white ${compact ? "text-sm" : "text-lg"}`}>{title}</span>
      <span className="mt-1 text-xs text-slate-400">{hint ?? "or drop files here · stays on your device"}</span>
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
  return <p className={`text-sm ${error ? "text-rose-300" : "text-slate-400"}`}>{children}</p>;
}
