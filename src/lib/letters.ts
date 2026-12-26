/** The words of the letters. Used by the form in the browser, so there is no server code here. */
export const LETTER_KINDS = {
  OFFER: { name: "Offer letter", subject: "Offer letter", what: "You want to hire somebody and ask if they accept" },
  APPOINTMENT: { name: "Appointment letter", subject: "Appointment letter", what: "They accepted, and you confirm the job and its terms" },
  EXPERIENCE: { name: "Experience letter", subject: "Experience letter", what: "You confirm that somebody worked with you" },
  WARNING: { name: "Warning letter", subject: "Warning letter", what: "Something must change, and you put it in writing" },
} as const;
export type LetterKind = keyof typeof LETTER_KINDS;
export const isLetterKind = (k: string): k is LetterKind => Object.hasOwn(LETTER_KINDS, k);
export const TITLES = ["Mr.", "Ms.", "Mrs.", "Miss", "Dr."] as const;

export type Field = { key: string; label: string; type: "date" | "money" | "number" | "text" | "long" | "choice"; for: LetterKind[]; need?: boolean; hint?: string; placeholder?: string; options?: string[] };
export const FIELDS: Field[] = [
  { key: "salary", label: "Salary a month (Rs)", type: "money", for: ["OFFER", "APPOINTMENT"], placeholder: "e.g. 30000", hint: "Leave it empty if the pay is not fixed" },
  { key: "start", label: "First day of work", type: "date", for: ["OFFER", "APPOINTMENT"], need: true },
  { key: "hours", label: "Working hours", type: "text", for: ["OFFER", "APPOINTMENT"], placeholder: "e.g. Monday to Saturday, 9 am to 5 pm" },
  { key: "probation", label: "Probation (months)", type: "number", for: ["OFFER", "APPOINTMENT"], placeholder: "e.g. 3" },
  { key: "notice", label: "Notice before leaving (days)", type: "number", for: ["APPOINTMENT"], placeholder: "e.g. 30" },
  { key: "answerBy", label: "Answer until", type: "date", for: ["OFFER"] },
  { key: "from", label: "Worked from", type: "date", for: ["EXPERIENCE"], need: true },
  { key: "to", label: "Worked until", type: "date", for: ["EXPERIENCE"], hint: "Leave it empty if they still work here" },
  { key: "duties", label: "Main duties", type: "long", for: ["EXPERIENCE"], placeholder: "e.g. teaching web development and checking assignments" },
  { key: "level", label: "Which warning", type: "choice", for: ["WARNING"], options: ["First", "Second", "Final"] },
  { key: "incident", label: "Day it happened", type: "date", for: ["WARNING"] },
  { key: "what", label: "What happened", type: "long", for: ["WARNING"], need: true, placeholder: "e.g. You came late on 3, 5 and 9 December without telling the office." },
  { key: "change", label: "What must change", type: "long", for: ["WARNING"], need: true, placeholder: "e.g. Please come on time every day and tell the office before 8 am if you cannot come." },
];

export type Details = Record<string, string>;
const longDate = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "____________");
const stop = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const units = (n: string, one: string) => `${n} ${one}${n === "1" ? "" : "s"}`;

export function letterSubject(kind: LetterKind, d: Details): string {
  return kind === "WARNING" ? `${d.level || "First"} warning letter` : LETTER_KINDS[kind].subject;
}

/** Writes the letter from the details. The office can change every word afterwards. */
export function writeLetter(kind: LetterKind, who: { title: string; name: string; job: string; institute: string }, d: Details): string {
  const person = [who.title, who.name || "____________"].filter(Boolean).join(" "), job = who.job || "____________", place = who.institute;
  const salary = Number(d.salary) > 0 ? `Rs ${Number(d.salary).toLocaleString("en-US")}` : "";
  const parts: string[] = [];

  if (kind === "OFFER") {
    parts.push(`We are pleased to offer you the position of ${job} at ${place}. Your first day of work will be ${longDate(d.start)}.`);
    const terms = [salary && `Your salary will be ${salary} a month.`, d.hours && `Your working hours will be ${stop(d.hours)}`, d.probation && (d.probation === "1" ? "The first month will be a probation period." : `The first ${d.probation} months will be a probation period.`)].filter(Boolean);
    if (terms.length) parts.push(terms.join(" "));
    parts.push(`If you accept this offer, please sign this letter and return it to our office${d.answerBy ? ` by ${longDate(d.answerBy)}` : ""}.`, "We look forward to working with you.");
  } else if (kind === "APPOINTMENT") {
    parts.push(`We are pleased to appoint you as ${job} at ${place} from ${longDate(d.start)}. The terms of your appointment are:`);
    const terms = [
      salary && `Your salary is ${salary} a month.`,
      d.hours && `Your working hours are ${stop(d.hours)}`,
      d.probation && (d.probation === "1" ? "The first month is a probation period." : `The first ${d.probation} months are a probation period.`),
      d.notice && `You or the institute can end this appointment with ${units(d.notice, "day")}' written notice.`.replace("day'", "day's"),
      "Please follow the rules of the institute, and keep its records and the information of students private.",
    ].filter(Boolean);
    parts.push(terms.map((t, i) => `${i + 1}. ${t}`).join("\n"), "Please sign this letter to show that you accept these terms.", "We welcome you to our team and wish you success.");
  } else if (kind === "EXPERIENCE") {
    parts.push(d.to ? `This is to certify that ${person} worked at ${place} as ${job} from ${longDate(d.from)} to ${longDate(d.to)}.` : `This is to certify that ${person} has been working at ${place} as ${job} since ${longDate(d.from)}.`);
    if (d.duties) parts.push(`The main duties ${d.to ? "were" : "are"} ${stop(d.duties)}`);
    parts.push(`We wish ${person} every success in the future.`);
  } else {
    parts.push(`This is your ${(d.level || "First").toLowerCase()} warning.`);
    parts.push(`${d.incident ? `It is about ${longDate(d.incident)}. ` : ""}${d.what ? stop(d.what) : "____________"}`, d.change ? stop(d.change) : "____________");
    parts.push(d.level === "Final" ? "This is the final warning. If this happens again, the institute may end your employment." : "If this happens again, the institute may take further action.", "If you want to explain your side, please write to the office.");
  }
  return parts.join("\n\n");
}

/** The line that the employee signs, if there is one. */
export const RECEIPT: Record<LetterKind, string> = { OFFER: "I accept this offer.", APPOINTMENT: "I accept this appointment and its terms.", EXPERIENCE: "", WARNING: "I have received this letter." };
