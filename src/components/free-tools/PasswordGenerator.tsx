"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { btn, btnGhost, label, panel } from "./ui";

const SETS = {
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  lower: "abcdefghijkmnopqrstuvwxyz",
  digits: "23456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?",
};
type Opts = { length: number; upper: boolean; lower: boolean; digits: boolean; symbols: boolean };

/** Uniform random index with crypto, without modulo bias */
function rand(n: number) {
  const max = Math.floor(0x100000000 / n) * n;
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a);
  while (a[0] >= max);
  return a[0] % n;
}

function generate(o: Opts) {
  const sets = (["upper", "lower", "digits", "symbols"] as const).filter((k) => o[k]).map((k) => SETS[k]);
  if (!sets.length) return "";
  const all = sets.join("");
  // one from each chosen set, the rest from all, then shuffled
  const chars = sets.map((s) => s[rand(s.length)]);
  while (chars.length < o.length) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function strength(o: Opts) {
  const pool = (o.upper ? 24 : 0) + (o.lower ? 25 : 0) + (o.digits ? 8 : 0) + (o.symbols ? 23 : 0);
  const bits = pool ? o.length * Math.log2(pool) : 0;
  if (bits >= 90) return { text: "Very strong", cls: "bg-emerald-400", w: "100%" };
  if (bits >= 65) return { text: "Strong", cls: "bg-emerald-400", w: "78%" };
  if (bits >= 45) return { text: "Okay", cls: "bg-brand-500", w: "52%" };
  return { text: "Weak", cls: "bg-rose-400", w: "25%" };
}

export function PasswordGenerator() {
  const [o, setO] = useState<Opts>({ length: 16, upper: true, lower: true, digits: true, symbols: true });
  const [pw, setPw] = useState("");
  const [copied, setCopied] = useState(false);
  const regen = useCallback(() => setPw(generate(o)), [o]);
  useEffect(() => {
    regen();
  }, [regen]);
  const st = strength(o);

  return (
    <div className={`${panel} mx-auto max-w-2xl space-y-6`}>
      <div className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white p-4">
        <code className="flex-1 break-all font-mono text-xl text-slate-900 sm:text-xl">{pw || "Pick at least one option"}</code>
        <button type="button" aria-label="New password" className={btnGhost} onClick={regen}>
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>
      <div>
        <div className="h-2 overflow-hidden rounded-full bg-brand-50">
          <div className={`h-full ${st.cls} transition-[width]`} style={{ width: st.w }} />
        </div>
        <p className="mt-1.5 text-base text-slate-600">Strength: <b className="text-slate-900">{st.text}</b></p>
      </div>
      <div>
        <span className={label}>Length: {o.length}</span>
        <input
          type="range"
          min={8}
          max={40}
          value={o.length}
          onChange={(e) => setO({ ...o, length: +e.target.value })}
          className="w-full accent-slate-900"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["upper", "Uppercase (A–Z)"],
            ["lower", "Lowercase (a–z)"],
            ["digits", "Numbers (2–9)"],
            ["symbols", "Symbols (!@#$…)"],
          ] as const
        ).map(([k, name]) => (
          <label key={k} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-800">
            <input type="checkbox" checked={o[k]} onChange={(e) => setO({ ...o, [k]: e.target.checked })} className="h-4 w-4 accent-slate-900" />
            {name}
          </label>
        ))}
      </div>
      <button
        type="button"
        className={`${btn} w-full`}
        disabled={!pw}
        onClick={() =>
          navigator.clipboard?.writeText(pw).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
        }
      >
        <Copy className="h-4 w-4" /> {copied ? "Copied!" : "Copy password"}
      </button>
      <p className="text-center text-base text-slate-600">Made on your device with secure randomness. Nothing is sent or saved.</p>
    </div>
  );
}
