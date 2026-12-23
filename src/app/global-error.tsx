"use client";

import { useEffect } from "react";
import { ProblemPage, problemButton } from "@/components/problem-page";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  void reset;
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <ProblemPage title="Something went wrong" text="The page could not load. Try again in a moment. If it happens again, call or message the institute." action={<button type="button" onClick={() => window.location.reload()} className={problemButton}>Try again</button>} />
      </body>
    </html>
  );
}
