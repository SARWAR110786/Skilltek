"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

const QUIZ = [
  { q: "Which one styles a web page?", a: ["HTML", "CSS", "SQL", "Python"], right: 1 },
  { q: "Which file type can keep a clear background?", a: ["JPG", "MP3", "PNG", "TXT"], right: 2 },
  { q: "What does Ctrl + Z do?", a: ["Saves the file", "Prints the page", "Closes the program", "Goes one step back"], right: 3 },
];

/** Three real questions that work the way a quiz in the student portal does. */
export function SampleQuiz() {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const done = at === QUIZ.length;
  const item = QUIZ[Math.min(at, QUIZ.length - 1)];
  const button = "inline-flex h-12 cursor-pointer items-center rounded-full bg-brand-600 px-7 text-lg font-semibold text-white transition-colors hover:bg-brand-700";
  return (
    <div className="rounded-2xl bg-white p-6 text-slate-900 sm:p-7">
      <p className="border-b border-slate-200 pb-4 text-slate-600" aria-live="polite">{done ? "Your result" : `Question ${at + 1} of ${QUIZ.length}`}</p>
      {done ? (
        <div className="pt-6">
          <p className="font-display text-5xl font-semibold text-slate-900">{score} out of {QUIZ.length}</p>
          <p className="mb-6 mt-3 text-lg text-slate-700">In the portal your teacher sees the result too.</p>
          <button type="button" className={button} onClick={() => { setAt(0); setPicked(null); setScore(0); }}>Start again</button>
        </div>
      ) : (
        <>
          <h3 className="py-6 text-2xl font-semibold text-slate-900 sm:text-[28px]">{item.q}</h3>
          <ul className="border-t border-slate-200">
            {item.a.map((a, i) => {
              const right = picked !== null && i === item.right;
              const wrong = picked === i && i !== item.right;
              return (
                <li key={a} className="border-b border-slate-200">
                  <button
                    type="button"
                    aria-disabled={picked !== null}
                    onClick={() => {
                      if (picked !== null) return;
                      setPicked(i);
                      if (i === item.right) setScore(score + 1);
                    }}
                    className={cn("flex min-h-14 w-full items-center gap-4 px-3 text-left text-lg text-slate-900", picked === null ? "cursor-pointer hover:bg-brand-50" : "cursor-default", right && "bg-brand-50 font-semibold")}
                  >
                    <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border", right ? "border-brand-600 bg-brand-600 text-white" : wrong ? "border-rose-700 bg-rose-700 text-white" : "border-slate-400")}>
                      {right && <Check className="h-4 w-4" aria-label="Right answer" />}
                      {wrong && <X className="h-4 w-4" aria-label="Your answer, not right" />}
                    </span>
                    {a}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 h-12">
            {picked !== null && <button type="button" className={button} onClick={() => { setAt(at + 1); setPicked(null); }}>{at + 1 < QUIZ.length ? "Next question" : "See the result"}</button>}
          </div>
        </>
      )}
    </div>
  );
}
