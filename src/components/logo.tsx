import { useId } from "react";
import { LOGO_SKILL, LOGO_TEK, LOGO_VIEWBOX } from "@/lib/logo";

export function Logo({ className = "h-6 w-auto", onBlue }: { className?: string; /** Lighter second half, for blue backgrounds. */ onBlue?: boolean }) {
  const id = useId();
  return (
    <svg className={className} viewBox={LOGO_VIEWBOX} role="img" aria-label="SkillTek">
      <defs>
        <linearGradient id={id} x1="0.6" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={onBlue ? "#ffffff" : "#00b7ff"} />
          <stop offset="1" stopColor={onBlue ? "#a6d4ff" : "#0a4fe0"} />
        </linearGradient>
      </defs>
      <path d={LOGO_SKILL} fill="currentColor" fillRule="evenodd" />
      <path d={LOGO_TEK} fill={`url(#${id})`} fillRule="evenodd" />
    </svg>
  );
}
