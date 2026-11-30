// Shared class names for the free tools (dark SkillTek theme)
export const panel = "rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6";
export const input =
  "w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";
export const label = "mb-1.5 block text-sm font-medium text-slate-300";
export const btn =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-brand-400 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50";
export const stat = "rounded-xl border border-white/10 bg-white/[0.04] p-4 text-center";

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
