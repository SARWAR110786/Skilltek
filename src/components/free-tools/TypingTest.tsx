"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { btnGhost, panel, stat } from "./ui";

const PASSAGES = [
  "Learning to type quickly and accurately is one of the most useful computer skills. Keep your fingers on the home row, look at the screen instead of the keyboard and practise a little every day. Speed will come naturally once your accuracy is high.",
  "Artificial intelligence is changing how we work and learn. Tools that write, design and automate tasks are now part of everyday life. The people who understand these tools and know how to use them well will have the best opportunities in the future.",
  "A good website helps a small business reach new customers. It should load fast, look clean on a mobile phone and make it easy for visitors to call, send a message or place an order. Clear words and real photos build trust.",
  "Thatta is a historic city in Sindh, known for the Makli necropolis and the Shah Jahan Mosque. Today many young people from the area are learning computer and digital skills to build careers in freelancing, design and software.",
];
const SECONDS = 60;

export function TypingTest() {
  const [seed, setSeed] = useState(0);
  const text = PASSAGES[seed % PASSAGES.length];
  const [typed, setTyped] = useState("");
  const [start, setStart] = useState<number | null>(null);
  const [nowT, setNowT] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);

  const elapsed = start ? Math.min(SECONDS, (nowT - start) / 1000) : 0;
  const done = elapsed >= SECONDS || typed.length >= text.length;

  useEffect(() => {
    if (!start || done) return;
    const id = setInterval(() => setNowT(Date.now()), 200);
    return () => clearInterval(id);
  }, [start, done]);

  const { correct, errors } = useMemo(() => {
    let c = 0;
    for (let i = 0; i < typed.length; i++) if (typed[i] === text[i]) c++;
    return { correct: c, errors: typed.length - c };
  }, [typed, text]);

  const minutes = Math.max(elapsed, 1) / 60;
  const wpm = start ? Math.round(correct / 5 / minutes) : 0;
  const accuracy = typed.length ? Math.round((correct / typed.length) * 100) : 100;

  const reset = (next = false) => {
    setTyped("");
    setStart(null);
    setNowT(0);
    if (next) setSeed((s) => s + 1);
    setTimeout(() => area.current?.focus(), 0);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={stat}>
          <p className="text-3xl font-bold text-white">{Math.ceil(SECONDS - elapsed)}</p>
          <p className="text-xs uppercase tracking-wide text-slate-400">Seconds left</p>
        </div>
        <div className={stat}>
          <p className="text-3xl font-bold text-brand-300">{wpm}</p>
          <p className="text-xs uppercase tracking-wide text-slate-400">Words / min</p>
        </div>
        <div className={stat}>
          <p className="text-3xl font-bold text-white">{accuracy}%</p>
          <p className="text-xs uppercase tracking-wide text-slate-400">Accuracy</p>
        </div>
        <div className={stat}>
          <p className="text-3xl font-bold text-rose-300">{errors}</p>
          <p className="text-xs uppercase tracking-wide text-slate-400">Mistakes</p>
        </div>
      </div>

      <div className={panel} onClick={() => area.current?.focus()}>
        <p className="select-none font-mono text-lg leading-relaxed">
          {text.split("").map((ch, i) => {
            const t = typed[i];
            const cls =
              t == null
                ? i === typed.length
                  ? "border-b-2 border-brand-400 text-slate-300"
                  : "text-slate-500"
                : t === ch
                  ? "text-emerald-300"
                  : "bg-rose-500/30 text-rose-200";
            return (
              <span key={i} className={cls}>
                {ch}
              </span>
            );
          })}
        </p>
        <textarea
          ref={area}
          value={typed}
          disabled={done}
          onChange={(e) => {
            if (!start) {
              setStart(Date.now());
              setNowT(Date.now());
            }
            setTyped(e.target.value.slice(0, text.length));
          }}
          onPaste={(e) => e.preventDefault()}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Type the passage here"
          placeholder="Start typing here — the timer starts with your first key…"
          className="mt-4 h-28 w-full resize-none rounded-lg border border-white/15 bg-slate-950/60 p-3 font-mono text-sm text-white outline-none focus:border-brand-500"
        />
      </div>

      {done && (
        <div className="rounded-2xl border border-brand-400/30 bg-brand-600/10 p-5 text-center">
          <p className="text-lg font-semibold text-white">
            Your speed: <span className="text-brand-300">{wpm} WPM</span> at {accuracy}% accuracy
          </p>
          <p className="mt-1 text-sm text-slate-400">
            {wpm >= 40 ? "Excellent — that's a professional typing speed!" : wpm >= 25 ? "Good — keep practising to reach 40 WPM." : "Keep practising a few minutes every day."}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" className={btnGhost} onClick={() => reset()}>
          <RotateCcw className="h-4 w-4" /> Restart
        </button>
        <button type="button" className={btnGhost} onClick={() => reset(true)}>
          New passage
        </button>
      </div>
    </div>
  );
}
