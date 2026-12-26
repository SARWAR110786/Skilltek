/** Reads a CSV file. Excel saves it with commas, semicolons or tabs, depending on the computer. */
export function readCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const top = src.slice(0, 2000);
  const mark = [",", ";", "\t"].sort((a, b) => top.split(b).length - top.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (src[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === mark) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  row.push(field); rows.push(row);
  // Our own files put ' before a text that starts like a formula.
  return rows.map((r) => r.map((v) => v.trim().replace(/^'(?=[=+\-@])/, "")));
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export const monthNumber = (s: string) => MONTHS.indexOf(s.trim().slice(0, 3).toLowerCase()) + 1;

const real = (y: number, m: number, d: number): string | null => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 1950 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};
const SHORT = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:[ ,].*)?$/;

/** 5/12/2026 is 5 December here and 12 May in American Excel. The other dates of the same file tell which one it is. */
export function dateOrder(values: string[]): "day" | "month" | "mixed" {
  let day = false, month = false;
  for (const v of values) { const m = SHORT.exec(v); if (m) { if (+m[1] > 12) day = true; if (+m[2] > 12) month = true; } }
  return day && month ? "mixed" : month ? "month" : "day";
}

/** 2026-12-05, 05 Dec 2026, December 5, 2026 or 5/12/2026 → 2026-12-05. Null when it is no date. */
export function readDate(text: string, order: "day" | "month" | "mixed"): string | null {
  const v = text.trim();
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ,].*)?$/.exec(v);
  if (m) return real(+m[1], +m[2], +m[3]);
  if ((m = SHORT.exec(v))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return order === "mixed" ? null : order === "month" ? real(y, +m[1], +m[2]) : real(y, +m[2], +m[1]); }
  if ((m = /^(\d{1,2})[ -]([A-Za-z]{3,9})\.?,?[ -](\d{4}|\d{2})(?:[ ,].*)?$/.exec(v)) && monthNumber(m[2])) return real(+m[3] < 100 ? 2000 + +m[3] : +m[3], monthNumber(m[2]), +m[1]);
  if ((m = /^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})/.exec(v)) && monthNumber(m[1])) return real(+m[3], monthNumber(m[1]), +m[2]);
  return null;
}

/** "Rs 3,500" → 3500. Empty gives 0, a wrong number null. */
export function readMoney(text: string): number | null {
  const v = text.replace(/^(rs\.?|pkr)/i, "").replace(/[,\s]/g, "").replace(/%$/, "");
  if (v === "" || v === "-") return 0;
  return /^\d+(\.\d+)?$/.test(v) && +v <= 100_000_000 ? Math.round(+v * 100) / 100 : null;
}

/** "December 2026", "Dec-26", "12/2026" or "2026-12" */
export function readMonthYear(text: string): { month: number; year: number } | null {
  const v = text.trim();
  let m = /^([A-Za-z]{3,9})[ ,/-]+(\d{4}|\d{2})$/.exec(v);
  let month = 0, year = 0;
  if (m) [month, year] = [monthNumber(m[1]), +m[2]];
  else if ((m = /^(\d{1,2})[/-](\d{4})$/.exec(v))) [month, year] = [+m[1], +m[2]];
  else if ((m = /^(\d{4})[/-](\d{1,2})$/.exec(v))) [month, year] = [+m[2], +m[1]];
  if (year > 0 && year < 100) year += 2000;
  return month >= 1 && month <= 12 && year >= 2000 && year <= 2100 ? { month, year } : null;
}
