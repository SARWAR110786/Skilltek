"use client";

import { useState } from "react";
import { SmartFileInput } from "@/components/smart-file-input";
import { Field, Input } from "@/components/ui";

/** A link or a file. The link comes first: big files stay in the student's own Drive. */
export function SubmitWork() {
  const [way, setWay] = useState<"link" | "file">("link");
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 font-semibold text-slate-800">How do you send it?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {([["link", "Share a link", "Google Drive, Docs, YouTube or any other"], ["file", "Upload a file", "Photo, PDF or document, 6 MB at most"]] as const).map(([k, name, what]) => (
            <label key={k} className="cursor-pointer rounded-lg border border-slate-300 px-4 py-3 transition-colors hover:border-brand-600 has-checked:border-brand-600 has-checked:bg-brand-50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600">
              <input type="radio" name="way" value={k} checked={way === k} onChange={() => setWay(k)} className="sr-only" />
              <span className="block font-semibold text-slate-900">{name}</span><span className="block text-base text-slate-600">{what}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {way === "link" ? (
        <Field label="Link" required hint="In Google Drive press Share, choose Anyone with the link, then Copy link and paste it here.">
          <Input name="link" type="text" inputMode="url" required maxLength={1000} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://drive.google.com/..." />
        </Field>
      ) : (
        <Field label="Files" required hint="Select multiple files if needed"><SmartFileInput required /></Field>
      )}
    </>
  );
}
