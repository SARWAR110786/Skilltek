"use client";

import { useEffect } from "react";
import { ProblemPage, problemButton } from "@/components/problem-page";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  void reset;
  useEffect(() => {
    console.error(error);
    // After a site update, a page opened before the update can't talk to the
    // new server ("Server Action not found", old JS chunks, dropped stream).
    // A fresh page load fixes it, so do that automatically, once per minute
    // at most, to avoid a reload loop.
    const msg = `${error?.name ?? ""} ${error?.message ?? ""}`;
    const stale =
      /Server Action .* (was )?not found|UnrecognizedActionError|Failed to find Server Action|ChunkLoadError|Loading chunk|Minified React error #412|Connection closed/i.test(
        msg,
      );
    if (stale) {
      try {
        const last = Number(sessionStorage.getItem("st-stale-reload") || 0);
        if (Date.now() - last > 60_000) {
          sessionStorage.setItem("st-stale-reload", String(Date.now()));
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }, [error]);

  const offline = /Failed to fetch|NetworkError|Load failed|network connection|fetch failed/i.test(
    `${error?.message ?? ""}`,
  );
  return offline ? (
    <ProblemPage title="No connection" text="Your internet stopped before the page could load. Check it, then try again." action={<button type="button" onClick={() => window.location.reload()} className={problemButton}>Try again</button>} />
  ) : (
    <ProblemPage title="Something went wrong" text="The page could not load. Try again in a moment. If it happens again, call or message the institute." action={<button type="button" onClick={() => window.location.reload()} className={problemButton}>Try again</button>} />
  );
}
