"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { btnGhost, panel, stat } from "./ui";

const title = (s: string) => s.toLowerCase().replace(/(^|[\s(\-"'])([a-z])/g, (_, a: string, c: string) => a + c.toUpperCase());
const sentence = (s: string) => s.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, a: string, c: string) => a + c.toUpperCase());

export function WordCounter() {
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const sentences = text.split(/[.!?۔]+/).filter((s) => s.trim()).length;
  const paragraphs = text.split(/\n\s*\n/).filter((s) => s.trim()).length;
  const minutes = Math.max(1, Math.round(words / 200));

  const stats = [
    ["Words", words],
    ["Characters", text.length],
    ["No spaces", text.replace(/\s/g, "").length],
    ["Sentences", sentences],
    ["Paragraphs", paragraphs],
    ["Reading time", words ? `${minutes} min` : "0 min"],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([k, v]) => (
          <div key={k} className={stat}>
            <p className="text-2xl font-bold text-white">{v}</p>
            <p className="text-xs uppercase tracking-wide text-slate-400">{k}</p>
          </div>
        ))}
      </div>
      <div className={panel}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or paste your text here…"
          aria-label="Your text"
          className="h-72 w-full resize-y rounded-lg border border-white/15 bg-slate-950/60 p-4 text-sm leading-relaxed text-white outline-none focus:border-brand-500"
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["UPPERCASE", (s: string) => s.toUpperCase()],
              ["lowercase", (s: string) => s.toLowerCase()],
              ["Title Case", title],
              ["Sentence case", sentence],
              ["Remove extra spaces", (s: string) => s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim()],
            ] as const
          ).map(([name, fn]) => (
            <button key={name} type="button" className={btnGhost} onClick={() => setText(fn(text))}>
              {name}
            </button>
          ))}
          <button
            type="button"
            className={btnGhost}
            disabled={!text}
            onClick={() => {
              navigator.clipboard?.writeText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            <Copy className="h-4 w-4" /> {copied ? "Copied!" : "Copy"}
          </button>
          <button type="button" className={btnGhost} disabled={!text} onClick={() => setText("")}>
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
