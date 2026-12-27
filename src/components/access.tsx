"use client";

import { createContext, useContext, type ReactNode } from "react";
import { areaOf } from "@/lib/staff-areas";

type Access = { areas: string[] | null; mayDelete: boolean };
const Limits = createContext<Access>({ areas: null, mayDelete: true });

/** What this login may open, so the pages do not show links and buttons that would be refused. The server checks again. */
export const AccessProvider = ({ areas, mayDelete, children }: Access & { children: ReactNode }) => <Limits.Provider value={{ areas, mayDelete }}>{children}</Limits.Provider>;
export const useMayDelete = () => useContext(Limits).mayDelete;
export function useMayOpen() {
  const { areas } = useContext(Limits);
  return (href: string) => { const area = areaOf(href); return !areas || (area !== null && areas.includes(area)); };
}
