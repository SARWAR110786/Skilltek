"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import { btn, btnGhost, input, label, panel } from "./ui";

export function TextToSpeech() {
  const [text, setText] = useState("Welcome to SkillTek Institute and Media Solutions, Thatta. Learn IT and AI skills for a better future.");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState("");
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [state, setState] = useState<"idle" | "speaking" | "paused">("idle");
  // known only in the browser (avoids a server / client mismatch)
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => setSupported("speechSynthesis" in window), []);

  useEffect(() => {
    if (!supported) return;
    const load = () => {
      const v = speechSynthesis.getVoices();
      setVoices(v);
      setVoice((cur) => cur || v.find((x) => x.lang.startsWith("en"))?.name || v[0]?.name || "");
    };
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      speechSynthesis.removeEventListener("voiceschanged", load);
      speechSynthesis.cancel();
    };
  }, [supported]);

  const speak = () => {
    if (!text.trim()) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = voices.find((x) => x.name === voice);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    }
    u.rate = rate;
    u.pitch = pitch;
    u.onend = () => setState("idle");
    u.onerror = () => setState("idle");
    speechSynthesis.speak(u);
    setState("speaking");
  };

  if (supported === null) return null;
  if (!supported) return <p className="text-slate-400">Your browser doesn&apos;t support speech. Please try Chrome or Edge.</p>;

  const sorted = [...voices].sort((a, b) => Number(b.lang.startsWith("ur")) - Number(a.lang.startsWith("ur")) || a.lang.localeCompare(b.lang));

  return (
    <div className={`${panel} mx-auto max-w-3xl space-y-5`}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="Text to read" className={`${input} h-48 resize-y leading-relaxed`} placeholder="Type or paste text (English, Urdu…)" />
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="sm:col-span-3">
          <span className={label}>Voice ({voices.length} on this device{voices.some((v) => v.lang.startsWith("ur")) ? ", including Urdu" : ""})</span>
          <select className={input} value={voice} onChange={(e) => setVoice(e.target.value)}>
            {sorted.map((v) => (
              <option key={v.name} value={v.name} className="bg-slate-900">
                {v.name} — {v.lang}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={label}>Speed: {rate.toFixed(1)}×</span>
          <input type="range" min={0.5} max={2} step={0.1} value={rate} onChange={(e) => setRate(+e.target.value)} className="w-full accent-indigo-500" />
        </label>
        <label>
          <span className={label}>Pitch: {pitch.toFixed(1)}</span>
          <input type="range" min={0.5} max={2} step={0.1} value={pitch} onChange={(e) => setPitch(+e.target.value)} className="w-full accent-indigo-500" />
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        {state === "idle" && (
          <button type="button" className={btn} onClick={speak} disabled={!text.trim()}><Play className="h-4 w-4" /> Read aloud</button>
        )}
        {state === "speaking" && (
          <button type="button" className={btn} onClick={() => { speechSynthesis.pause(); setState("paused"); }}><Pause className="h-4 w-4" /> Pause</button>
        )}
        {state === "paused" && (
          <button type="button" className={btn} onClick={() => { speechSynthesis.resume(); setState("speaking"); }}><Play className="h-4 w-4" /> Resume</button>
        )}
        <button type="button" className={btnGhost} disabled={state === "idle"} onClick={() => { speechSynthesis.cancel(); setState("idle"); }}><Square className="h-4 w-4" /> Stop</button>
      </div>
      <p className="text-xs text-slate-500">Voices come from your phone or computer, so the list differs between devices. For Urdu, Chrome on Android and Windows usually include an Urdu voice.</p>
    </div>
  );
}
