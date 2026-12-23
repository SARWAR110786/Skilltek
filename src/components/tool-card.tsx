import { ArrowUpRight } from "lucide-react";
import { TiltCard } from "@/components/tilt-card";
import { toolLogo, type AiTool } from "@/lib/ai-tools";
import { cn } from "@/lib/utils";

const PRICE = { Free: "bg-brand-600 text-white", "Free plan": "bg-brand-100 text-brand-800", Paid: "bg-slate-900 text-white" } as const;

export function ToolCard({ tool, tags }: { tool: AiTool; tags?: boolean }) {
  const logo = toolLogo(tool.name);
  return (
    <TiltCard className="h-full rounded-2xl bg-white shadow-[0_1px_2px_rgb(11_42_91/0.08),0_14px_34px_-22px_rgb(11_42_91/0.4)] ring-1 ring-slate-200">
      <a href={tool.url} target="_blank" rel="noopener nofollow" className="group relative z-10 flex h-full flex-col rounded-2xl p-5">
        <span className="flex items-start justify-between gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 rounded-xl bg-white object-cover shadow-[0_4px_14px_-4px_rgb(11_42_91/0.35)] ring-1 ring-slate-900/10 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
          ) : (
            <span aria-hidden="true" className="grid h-14 w-14 place-items-center rounded-xl bg-brand-700 font-display text-2xl text-white">{tool.name[0]}</span>
          )}
          <span className={cn("rounded-full px-3 py-1 text-[15px] font-semibold leading-tight", tool.price ? PRICE[tool.price] : "bg-slate-100 text-slate-700")}>{tool.price ?? "See price"}</span>
        </span>
        <span className="mt-5 flex items-center gap-1.5 font-display text-xl leading-tight text-slate-900 group-hover:text-brand-600">
          {tool.name}
          <ArrowUpRight aria-hidden="true" className="h-5 w-5 shrink-0 text-brand-600 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
        <span className="mt-2 text-[17px] leading-snug text-slate-700">{tool.text}</span>
        {tags && (tool.badge === "Taught at SkillTek" || tool.tags.length > 0) && (
          <span className="mt-auto pt-4 text-base text-slate-600">{tool.badge === "Taught at SkillTek" ? <b className="font-semibold text-brand-700">Taught at SkillTek</b> : tool.tags.join(", ")}</span>
        )}
        <span className="sr-only"> (opens the tool&apos;s own website)</span>
      </a>
    </TiltCard>
  );
}
