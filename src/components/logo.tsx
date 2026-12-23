import { useId } from "react";
import { LOGO_FULL_VIEWBOX, LOGO_LINE, LOGO_SKILL, LOGO_TEK, LOGO_VIEWBOX } from "@/lib/logo";

export function Logo({ className = "h-6 w-auto", onBlue, plain, full }: { className?: string; /** Lighter second half, for blue backgrounds. */ onBlue?: boolean; /** One flat colour for the second half. */ plain?: string; /** With the line "Institute & Media Solutions" under it. */ full?: boolean }) {
  const id = useId();
  return (
    <svg className={className} viewBox={full ? LOGO_FULL_VIEWBOX : LOGO_VIEWBOX} role="img" aria-label={full ? "SkillTek Institute & Media Solutions" : "SkillTek"}>
      {!plain && <defs>
        <linearGradient id={id} x1="0.6" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={onBlue ? "#ffffff" : "#00b7ff"} />
          <stop offset="1" stopColor={onBlue ? "#a6d4ff" : "#0a4fe0"} />
        </linearGradient>
      </defs>}
      <path d={LOGO_SKILL} fill="currentColor" fillRule="evenodd" />
      <path d={LOGO_TEK} fill={plain ?? `url(#${id})`} fillRule="evenodd" />
      {full && <path d={LOGO_LINE} fill="currentColor" fillRule="evenodd" />}
    </svg>
  );
}
