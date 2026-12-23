"use client";

import { useEffect } from "react";

const FREE = "input,textarea,select,[contenteditable],address,.tool-body,.can-copy";

/**
 * Makes copying the public pages harder: no selecting, no right click, no dragging pictures, no save or view-source keys.
 * It slows people down; it cannot fully stop them, because a browser has to receive a page to show it.
 * Fields, contact details and the free tools still work as normal.
 */
export function CopyGuard() {
  useEffect(() => {
    const free = (e: Event) => e.target instanceof Element && !!e.target.closest(FREE);
    const stop = (e: Event) => { if (!free(e)) e.preventDefault(); };
    const menu = (e: Event) => { if (!free(e) && !(e.target instanceof Element && e.target.closest("a"))) e.preventDefault(); };
    const keys = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
      if ((c && ["s", "u"].includes(k)) || (c && e.shiftKey && ["i", "j", "c"].includes(k)) || k === "f12") e.preventDefault();
    };
    document.addEventListener("copy", stop); document.addEventListener("cut", stop); document.addEventListener("dragstart", stop); document.addEventListener("contextmenu", menu); document.addEventListener("keydown", keys);
    return () => { document.removeEventListener("copy", stop); document.removeEventListener("cut", stop); document.removeEventListener("dragstart", stop); document.removeEventListener("contextmenu", menu); document.removeEventListener("keydown", keys); };
  }, []);
  return null;
}
