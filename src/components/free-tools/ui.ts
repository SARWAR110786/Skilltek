// Shared look of the free tools: white cards, clear fields, blue buttons.
export const panel = "rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgb(11_42_91/0.08),0_30px_60px_-36px_rgb(11_42_91/0.5)] ring-1 ring-slate-200 sm:p-8";
export const input =
  "min-h-13 w-full rounded-xl border border-slate-400 bg-white px-4 py-2.5 text-lg text-slate-900 outline-none transition placeholder:text-slate-500 hover:border-slate-600 focus:border-brand-600 focus:ring-4 focus:ring-brand-200";
export const label = "mb-2 block text-lg font-semibold text-slate-900";
export const btn =
  "inline-flex min-h-13 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-brand-500 to-brand-700 px-7 text-lg font-semibold text-white transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-600";
export const btnGhost =
  "inline-flex min-h-13 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-brand-50 px-6 text-lg font-semibold text-slate-900 transition hover:bg-brand-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:text-slate-500";
export const stat = "rounded-2xl bg-brand-50 p-5 text-center";

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
