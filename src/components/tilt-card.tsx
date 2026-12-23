"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A card that leans toward the cursor, with a light that follows it. Plain card on touch screens. */
export function TiltCard({ children, className, lean = 7 }: { children: ReactNode; className?: string; lean?: number }) {
  const rx = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const ry = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  return (
    <motion.div
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
        e.currentTarget.style.setProperty("--mx", `${x}px`);
        e.currentTarget.style.setProperty("--my", `${y}px`);
        ry.set((x / b.width - 0.5) * lean);
        rx.set((0.5 - y / b.height) * lean);
      }}
      onPointerLeave={() => { rx.set(0); ry.set(0); }}
      className={cn("spot", className)}
    >
      {children}
    </motion.div>
  );
}
