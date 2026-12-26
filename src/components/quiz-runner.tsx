"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Maximize, ShieldCheck } from "lucide-react";
import { QuizResult } from "@/components/quiz-result";
import { Alert, Button } from "@/components/ui";

type Answers = Record<string, string>;
type Result = { score: number; total: number; violated: boolean };
type Phase = "ready" | "running" | "warned" | "sending" | "done";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * Runs a quiz. The server counts the time from the first start. The answers are kept on this device and on the server
 * while the student works, and the last sending is repeated until the server has it.
 */
export function QuizRunner({ quizId, storeKey, minutes, started, head, children }: {
  quizId: string; storeKey: string; minutes: number;
  started: { left: number; leaves: number; answers: Answers } | null;
  head: React.ReactNode; children: React.ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [left, setLeft] = useState(started?.left ?? minutes * 60);
  const [note, setNote] = useState<{ text: string; signIn?: boolean; stop?: boolean } | null>(null);
  const [empty, setEmpty] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const now = useRef<Phase>("ready"), leaves = useRef(started?.leaves ?? 0), endAt = useRef(0), closing = useRef(false), calm = useRef(0), wake = useRef<(() => void) | null>(null), dirty = useRef(false);
  const go = useCallback((p: Phase) => { now.current = p; setPhase(p); }, []);

  const read = useCallback((): Answers => {
    const a: Answers = {};
    form.current?.querySelectorAll<HTMLInputElement>("input[type=radio]:checked").forEach((i) => { a[i.name.slice(2)] = i.value; });
    return a;
  }, []);
  // The device may refuse to keep anything (private mode): the server copy is still there.
  const keep = useCallback(() => { try { localStorage.setItem(storeKey, JSON.stringify({ answers: read(), leaves: leaves.current })); } catch { /* not kept */ } }, [read, storeKey]);
  const post = useCallback((body: object, last = false) => fetch(`/api/quiz/${quizId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: last, signal: last ? undefined : AbortSignal.timeout(45_000) }), [quizId]);

  const submit = useCallback(async (violated: boolean, spread = 0) => {
    if (now.current === "sending" || now.current === "done") return;
    keep();
    go("sending");
    setNote(null);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    // When the time ends for a whole class, they do not all send in the same second.
    if (spread) await wait(Math.random() * spread);
    for (let n = 0; ; n++) {
      try {
        const res = await post({ do: "submit", answers: read(), violated }), data = await res.json().catch(() => null);
        if (res.ok && data?.result) {
          try { localStorage.removeItem(storeKey); } catch { /* nothing kept */ }
          setResult(data.result);
          return go("done");
        }
        if (res.status === 401) return setNote({ text: "You are signed out. Your answers are safe on this device. Sign in again and open this quiz.", signIn: true, stop: true });
        if (res.status >= 400 && res.status < 500 && data?.error) return setNote({ text: data.error, stop: true });
      } catch { /* no internet, or the server is busy */ }
      setNote({ text: "Not saved yet. Your answers are safe on this device. Keep this page open, it tries again by itself." });
      await Promise.race([wait(Math.min(20_000, 2000 * 2 ** n) * (0.7 + Math.random() * 0.6)), new Promise<void>((r) => { wake.current = r; })]);
    }
  }, [go, keep, post, read, storeKey]);

  // Bring back the answers after the page was closed or loaded again.
  useEffect(() => {
    let kept: { answers?: Answers; leaves?: number } = {};
    try { kept = JSON.parse(localStorage.getItem(storeKey) ?? "{}") ?? {}; } catch { /* nothing kept */ }
    if (!started) return;
    leaves.current = Math.max(started.leaves, Number(kept.leaves) || 0);
    for (const [id, v] of Object.entries({ ...started.answers, ...kept.answers })) {
      const input = [...(form.current?.querySelectorAll<HTMLInputElement>("input[type=radio]") ?? [])].find((i) => i.name === `q_${id}` && i.value === v);
      if (input) input.checked = true;
    }
    endAt.current = Date.now() + started.left * 1000;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The clock
  useEffect(() => {
    if (phase === "sending" || phase === "done") return;
    const tick = () => {
      if (!endAt.current) return;
      const s = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) submit(false, 8000);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, submit]);

  // Leaving the quiz: the first time is a warning, the second time ends it.
  useEffect(() => {
    if (phase !== "running") return;
    const leave = () => {
      if (now.current !== "running" || closing.current || Date.now() < calm.current) return;
      leaves.current += 1;
      dirty.current = true;
      keep();
      if (leaves.current >= 2) submit(true); else go("warned");
    };
    const full = () => { if (!document.fullscreenElement) leave(); };
    const hidden = () => { if (document.hidden) leave(); };
    // A message on the screen takes the focus for a moment. Only a longer time counts.
    const blur = () => setTimeout(() => { if (!document.hasFocus()) leave(); }, 1500);
    const close = () => { closing.current = true; keep(); post({ do: "save", answers: read(), leaves: leaves.current }, true).catch(() => {}); setTimeout(() => { closing.current = false; }, 3000); };
    document.addEventListener("fullscreenchange", full);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("blur", blur);
    window.addEventListener("beforeunload", close);
    return () => {
      document.removeEventListener("fullscreenchange", full);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("blur", blur);
      window.removeEventListener("beforeunload", close);
    };
  }, [phase, go, keep, post, read, submit]);

  // A copy of the answers goes to the server about every half minute, when something changed.
  useEffect(() => {
    if (phase !== "running" && phase !== "warned") return;
    let on = true;
    (async () => {
      while (on) {
        await wait(25_000 + Math.random() * 15_000);
        if (!on || !dirty.current) continue;
        dirty.current = false;
        try { if (!(await post({ do: "save", answers: read(), leaves: leaves.current })).ok) dirty.current = true; } catch { dirty.current = true; }
      }
    })();
    return () => { on = false; };
  }, [phase, post, read]);

  async function begin() {
    // First, because the browser allows it only right after the click. A phone may not have it.
    try { await document.documentElement.requestFullscreen(); } catch { /* go on without */ }
    calm.current = Date.now() + 1500;
    if (phase === "warned") return go("running");
    setBusy(true);
    setNote(null);
    try {
      const res = await post({ do: "start" }), data = await res.json().catch(() => null);
      if (res.ok && data?.result) { setResult(data.result); return go("done"); }
      if (res.ok && data) { endAt.current = Date.now() + data.left * 1000; leaves.current = Math.max(leaves.current, data.leaves); calm.current = Date.now() + 1500; return go("running"); }
      setNote(res.status === 401 ? { text: "You are signed out. Please sign in again.", signIn: true } : { text: data?.error ?? "Many students are starting now. Wait a few seconds and press Start again. Your time has not started." });
    } catch { setNote({ text: "No connection. Check your internet and press Start again." }); } finally { setBusy(false); }
  }

  if (phase === "done" && result) return <QuizResult {...result} />;
  const clock = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  const notice = note && (
    <div aria-live="polite" className="mt-5 text-left">
      <Alert tone="error"><span>{note.text}</span></Alert>
      {note.signIn && <a href={`/login?next=/student/quizzes/${quizId}`} className="btn-row mt-3 min-h-11 px-4">Sign in</a>}
      {phase === "sending" && !note.stop && <Button type="button" className="mx-auto mt-4 flex" onClick={() => wake.current?.()}>Try now</Button>}
    </div>
  );

  return (
    <>
      {head}
      {phase === "ready" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center sm:p-8">
          <ShieldCheck className="mx-auto mb-3 h-9 w-9 text-brand-600" />
          <h2 className="text-lg font-semibold text-slate-900">{started ? "Your quiz is still running" : "Before you start"}</h2>
          <ul className="mx-auto mt-3 max-w-md list-disc space-y-1.5 pl-5 text-left text-base text-slate-700">
            {started ? <li>You have <strong className="tabular-nums">{clock}</strong> left. Your answers are still here.</li> : <li>You have {count(minutes, "minute")}. The time keeps running, also when you close or refresh the page.</li>}
            <li>Stay on this page in full screen until you submit.</li>
            <li>{leaves.current ? "You left the quiz one time already. If you leave it again, it ends with 0 marks." : "If you leave the quiz, you get one warning. The second time, it ends with 0 marks."}</li>
          </ul>
          {notice}
          <Button type="button" onClick={begin} disabled={busy} className="mt-6"><Maximize className="h-4 w-4" /> {busy ? "Starting..." : started ? "Continue quiz" : "Start quiz"}</Button>
        </div>
      )}
      {phase === "warned" && (
        <div role="alertdialog" aria-label="Warning" className="rounded-xl border border-rose-300 bg-white p-6 text-center sm:p-8">
          <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-rose-600" />
          <h2 className="text-lg font-semibold text-slate-900">You left the quiz</h2>
          <p className="mx-auto mt-2 max-w-md text-base text-slate-700">This is your only warning. If you leave again, the quiz ends with 0 marks. The time is running: <strong className="tabular-nums">{clock}</strong> left.</p>
          <Button type="button" onClick={begin} className="mt-6">Continue quiz</Button>
        </div>
      )}
      {phase === "sending" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">{note?.stop ? "Not saved" : "Saving your quiz..."}</h2>
          {!note && <p className="mt-2 text-base text-slate-700">Please keep this page open. It can take a few seconds.</p>}
          {notice}
        </div>
      )}
      {/* Always in the page, so the answers stay when it is covered. */}
      <form ref={form} hidden={phase !== "running"} className="space-y-5" onChange={() => { dirty.current = true; setEmpty(0); keep(); }}
        onSubmit={(e) => {
          e.preventDefault();
          const all = new Set([...form.current!.querySelectorAll<HTMLInputElement>("input[type=radio]")].map((i) => i.name)).size, open = all - Object.keys(read()).length;
          if (open && !empty) return setEmpty(open);
          submit(false);
        }}
      >
        <div className="sticky top-0 z-30 flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white max-lg:top-14">
          <span className="text-base font-medium">Time left</span>
          <span className="text-lg font-semibold tabular-nums">{clock}</span>
        </div>
        {children}
        {empty > 0 && <Alert tone="error"><span>{count(empty, "question")} {empty === 1 ? "has" : "have"} no answer. Press the button again to submit anyway.</span></Alert>}
        <Button type="submit" className="w-full sm:w-auto">{empty ? "Submit anyway" : "Submit quiz"}</Button>
      </form>
    </>
  );
}
