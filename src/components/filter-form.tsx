"use client";

import Form from "next/form";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Filters above a list. A choice (a list, a date, a tick) applies at once, so there is
 * no Show button to find; a typed search applies when Enter is pressed.
 */
export function FilterForm({ children, className }: { children: ReactNode; className?: string }) {
  const path = usePathname();
  return (
    <Form
      action={path}
      scroll={false}
      className={cn("filter-form", className)}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t.matches("select, input[type=date], input[type=month], input[type=checkbox], input[type=radio]")) (e.currentTarget as HTMLFormElement).requestSubmit();
      }}
    >
      {children}
    </Form>
  );
}
