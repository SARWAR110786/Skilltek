import {
  Cake,
  Combine,
  Eraser,
  FileImage,
  FileStack,
  Hash,
  ImageDown,
  Images,
  Keyboard,
  LayoutGrid,
  LockKeyhole,
  Minimize2,
  Percent,
  QrCode,
  RotateCw,
  Scissors,
  Stamp,
  Type,
  Volume2,
} from "lucide-react";
import type { ToolIcon } from "@/lib/free-tools";

export const TOOL_ICONS: Record<ToolIcon, React.ComponentType<{ className?: string }>> = {
  merge: Combine,
  split: Scissors,
  compress: Minimize2,
  rotate: RotateCw,
  organize: LayoutGrid,
  imgToPdf: FileStack,
  pdfToImg: FileImage,
  numbers: Hash,
  watermark: Stamp,
  eraser: Eraser,
  image: ImageDown,
  convert: Images,
  qr: QrCode,
  keyboard: Keyboard,
  text: Type,
  lock: LockKeyhole,
  percent: Percent,
  cake: Cake,
  speaker: Volume2,
};

/** Accent colours per category for the icon tiles */
export const CATEGORY_TILE: Record<string, string> = {
  pdf: "from-rose-500 to-orange-400",
  image: "from-sky-500 to-cyan-400",
  student: "from-brand-500 to-violet-500",
};
