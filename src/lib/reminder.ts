import { formatDate, formatCurrency } from "@/lib/utils";

export type Due = { month: string; amount: number; dueDate: Date };

/** 0300 1234567, +92 300 1234567 and 92 300 1234567 are the same mobile number. Null when WhatsApp cannot use it. */
export function whatsappNumber(...numbers: (string | null | undefined)[]): string | null {
  for (const n of numbers) {
    const d = (n ?? "").replace(/\D/g, "").replace(/^(0092|92|0)/, "");
    if (/^3\d{9}$/.test(d)) return `92${d}`;
  }
  return null;
}

/** The fee reminder, ready to send. With more than one unpaid slip it gives the months, the total and the first due date. */
export function reminderText(student: string, institute: string, dues: Due[]): string {
  const list = [...dues].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  const total = formatCurrency(list.reduce((n, d) => n + d.amount, 0));
  const months = [...new Set(list.map((d) => d.month))];
  const what = list.length === 1
    ? `The fee for ${student}, ${months[0]}, is ${total}. The due date is ${formatDate(list[0].dueDate)}.`
    : `The fees for ${student}, ${months.length > 1 ? `${months.slice(0, -1).join(", ")} and ${months.at(-1)}` : months[0]}, are ${total} in total. The first due date is ${formatDate(list[0].dueDate)}.`;
  return `Assalam o Alaikum. ${what} If you have already paid, please ignore this message. Thank you, ${institute}.`;
}
