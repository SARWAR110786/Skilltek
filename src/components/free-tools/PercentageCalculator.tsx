"use client";

import { useState } from "react";
import { input, label, panel } from "./ui";

/** Common Pakistani board grading */
function grade(p: number) {
  if (p >= 90) return "A++";
  if (p >= 80) return "A+";
  if (p >= 70) return "A";
  if (p >= 60) return "B";
  if (p >= 50) return "C";
  if (p >= 40) return "D";
  if (p >= 33) return "E";
  return "Fail";
}
const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
const fmt = (v: number) => (Number.isFinite(v) ? (Math.round(v * 100) / 100).toLocaleString() : "—");

function Field({ name, value, set, placeholder }: { name: string; value: string; set: (v: string) => void; placeholder?: string }) {
  return (
    <label>
      <span className={label}>{name}</span>
      <input type="number" inputMode="decimal" className={input} value={value} placeholder={placeholder} onChange={(e) => set(e.target.value)} />
    </label>
  );
}

export function PercentageCalculator() {
  const [ob, setOb] = useState("");
  const [tot, setTot] = useState("");
  const [p1, setP1] = useState("");
  const [x1, setX1] = useState("");
  const [a2, setA2] = useState("");
  const [b2, setB2] = useState("");
  const [price, setPrice] = useState("");
  const [off, setOff] = useState("");

  const pct = (num(ob) / num(tot)) * 100;
  const ok = Number.isFinite(pct) && num(tot) > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className={`${panel} lg:row-span-2`}>
        <h2 className="text-xl font-semibold text-slate-900">Exam marks to percentage and grade</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field name="Obtained marks" value={ob} set={setOb} placeholder="e.g. 845" />
          <Field name="Total marks" value={tot} set={setTot} placeholder="e.g. 1100" />
        </div>
        <div className="mt-6 rounded-xl border border-brand-400/25 bg-brand-600/10 p-6 text-center">
          <p className="font-display text-6xl text-slate-900">{ok ? `${fmt(pct)}%` : "—"}</p>
          <p className="mt-2 text-base text-slate-600">
            Grade: <b className="text-brand-700">{ok ? grade(pct) : "—"}</b>
          </p>
        </div>
        <p className="mt-3 text-base text-slate-600">Grades follow the common board scale (A++ 90%+, A+ 80%+, A 70%+, B 60%+, C 50%+, D 40%+, E 33%+).</p>
      </div>

      <div className={panel}>
        <h2 className="text-xl font-semibold text-slate-900">What is X% of a number?</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field name="Percent (%)" value={p1} set={setP1} placeholder="15" />
          <Field name="Of number" value={x1} set={setX1} placeholder="2500" />
        </div>
        <p className="mt-4 text-base text-slate-700">
          Answer: <b className="text-xl text-slate-900">{fmt((num(p1) / 100) * num(x1))}</b>
        </p>
        <h2 className="mt-6 text-xl font-semibold text-slate-900">A is what % of B?</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field name="A" value={a2} set={setA2} placeholder="30" />
          <Field name="B" value={b2} set={setB2} placeholder="120" />
        </div>
        <p className="mt-4 text-base text-slate-700">
          Answer: <b className="text-xl text-slate-900">{num(b2) ? `${fmt((num(a2) / num(b2)) * 100)}%` : "—"}</b>
        </p>
      </div>

      <div className={panel}>
        <h2 className="text-xl font-semibold text-slate-900">Discount calculator</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field name="Price (Rs)" value={price} set={setPrice} placeholder="5000" />
          <Field name="Discount (%)" value={off} set={setOff} placeholder="20" />
        </div>
        <p className="mt-4 text-base text-slate-700">
          You pay <b className="text-xl text-slate-900">Rs {fmt(num(price) * (1 - num(off) / 100))}</b>, you save Rs {fmt((num(price) * num(off)) / 100)}
        </p>
      </div>
    </div>
  );
}
