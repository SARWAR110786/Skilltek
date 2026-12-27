"use client";

import { Download, MessageCircle, Plus, Printer, Upload, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui";

const ICONS = { add: Plus, download: Download, upload: Upload, print: Printer, message: MessageCircle };

/**
 * A button that opens its form in a panel at the side of the screen, so the list stays in view behind it.
 * "#add" in the address opens it. With `back`, it is an edit form: it is open from the start and closing goes back.
 */
export function AddPanel({ title, subtitle, label, open = false, icon = "add", id, notice, back, children }: { title: string; subtitle?: string; label?: string; open?: boolean; icon?: keyof typeof ICONS; id?: string; notice?: ReactNode; back?: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const sent = useRef(false);
  const router = useRouter();
  const query = useSearchParams();
  const show = useCallback(() => { if (box.current && !box.current.open) box.current.showModal(); }, []);
  const hide = useCallback(() => {
    box.current?.close();
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    if (back) router.push(back, { scroll: false });
  }, [back, router]);

  useEffect(() => { if (open || back) show(); }, [open, back, show, query]);
  // The form was saved and the server sent the page again: close, unless it came back with an error.
  useEffect(() => {
    if (!sent.current) return;
    sent.current = false;
    if (!open && !back) box.current?.close();
  }, [children, open, back, query]);
  useEffect(() => {
    if (!id) return;
    const check = () => { if (location.hash === `#${id}`) show(); };
    check();
    addEventListener("hashchange", check);
    return () => removeEventListener("hashchange", check);
  }, [id, show]);

  const Icon = ICONS[icon];
  return (
    <>
      {!back && (
        <Button type="button" variant={icon === "add" ? "primary" : "secondary"} onClick={show}>
          <Icon className="h-4 w-4" /> {label ?? title}
        </Button>
      )}
      <dialog
        ref={box}
        aria-label={title}
        onCancel={(e) => { if (e.target !== box.current) return; e.preventDefault(); hide(); }}
        onSubmit={() => { sent.current = true; }}
        className="drawer m-0 ml-auto h-dvh max-h-none w-full max-w-[720px] bg-white p-0 text-left text-slate-700"
      >
        <div className="flex h-full flex-col">
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
              {subtitle && <p className="text-slate-500">{subtitle}</p>}
            </div>
            <button type="button" onClick={hide} aria-label="Close" className="btn-row h-11 w-11 justify-center px-0"><X className="h-5 w-5" /></button>
          </header>
          <div className="drawer-body min-h-0 flex-1 overflow-y-auto">
            {notice && <div className="px-5 pt-5 sm:px-7">{notice}</div>}
            {children}
          </div>
        </div>
      </dialog>
    </>
  );
}
