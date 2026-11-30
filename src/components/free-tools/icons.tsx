import { FileText, ImageDown, Keyboard, LockKeyhole, Percent, Type } from "lucide-react";
import type { FreeTool } from "@/lib/free-tools";

export const TOOL_ICONS: Record<FreeTool["icon"], React.ComponentType<{ className?: string }>> = {
  keyboard: Keyboard,
  image: ImageDown,
  pdf: FileText,
  text: Type,
  lock: LockKeyhole,
  percent: Percent,
};
