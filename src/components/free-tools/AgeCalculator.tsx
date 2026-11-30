"use client";

import { useEffect, useState } from "react";
import { input, label, panel, stat } from "./ui";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

function diff(a: Date, b: Date) {
  let y = b.getFullYear() - a.getFullYear(),
    m = b.getMonth() - a.getMonth(),
    d = b.getDate() - a.getDate();
  if (d < 0) {
    m--;
    d += new Date(b.getFullYear(), b.getMonth(), 0).getDate();
  }
  if (m < 0) {
    y--;
    m += 12;
  }
  return { y, m, d };
}

export function AgeCalculator() {
  const [dob, setDob] = useState("");
  // today's date is filled in on the device (the page itself is prerendered without a clock)
  const [on, setOn] = useState("");
  useEffect(() => setOn((v) => v || iso(new Date())), []);
  const a = parse(dob),
    b = parse(on);
  const ok = a && b && a <= b;
  const r = ok ? diff(a!, b!) : null;
  const days = ok ? Math.round((b!.getTime() - a!.getTime()) / 86400000) : 0;
  let next: Date | null = null;
  if (ok) {
    next = new Date(b!.getFullYear(), a!.getMonth(), a!.getDate());
    if (next < b!) next = new Date(b!.getFullYear() + 1, a!.getMonth(), a!.getDate());
  }
  const toNext = next ? Math.round((next.getTime() - b!.getTime()) / 86400000) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className={`${panel} grid gap-4 sm:grid-cols-2`}>
        <label>
          <span className={label}>Date of birth</span>
          <input type="date" className={input} value={dob} max={on} onChange={(e) => setDob(e.target.value)} style={{ colorScheme: "dark" }} />
        </label>
        <label>
          <span className={label}>Age on this date</span>
          <input type="date" className={input} value={on} onChange={(e) => setOn(e.target.value)} style={{ colorScheme: "dark" }} />
        </label>
      </div>
      {r ? (
        <>
          <div className="rounded-2xl border border-brand-400/25 bg-brand-600/10 p-6 text-center">
            <p className="text-4xl font-extrabold text-white sm:text-5xl">
              {r.y} <span className="text-xl font-semibold text-slate-400">years</span> {r.m} <span className="text-xl font-semibold text-slate-400">months</span> {r.d}{" "}
              <span className="text-xl font-semibold text-slate-400">days</span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className={stat}><p className="text-2xl font-bold text-white">{(r.y * 12 + r.m).toLocaleString()}</p><p className="text-xs uppercase tracking-wide text-slate-400">Months</p></div>
            <div className={stat}><p className="text-2xl font-bold text-white">{Math.floor(days / 7).toLocaleString()}</p><p className="text-xs uppercase tracking-wide text-slate-400">Weeks</p></div>
            <div className={stat}><p className="text-2xl font-bold text-white">{days.toLocaleString()}</p><p className="text-xs uppercase tracking-wide text-slate-400">Days</p></div>
            <div className={stat}><p className="text-2xl font-bold text-brand-300">{toNext === 0 ? "Today! 🎂" : `${toNext} days`}</p><p className="text-xs uppercase tracking-wide text-slate-400">Next birthday</p></div>
          </div>
        </>
      ) : (
        <p className="text-center text-sm text-slate-500">{dob && !ok ? "The date of birth must be before the second date." : "Pick your date of birth to see your exact age."}</p>
      )}
    </div>
  );
}
