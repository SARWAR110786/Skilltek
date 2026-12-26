import { Breadcrumbs } from "@/components/structured-data";
import Link from "next/link";
import { headers } from "next/headers";
import { connection } from "next/server";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/reveal";
import {
  findStudentByRoll,
  isValidRollFormat,
  normalizeRollInput,
  type VerifiedStudent,
  type VerifyStatus,
} from "@/lib/certificate";
import { rateLimit } from "@/lib/rate-limit";
import { formatDate } from "@/lib/utils";

export const metadata = {
  title: "Verify Student Status or Certificate | SkillTek Institute",
  description:
    "Check a SkillTek student or certificate with the roll number. Free and instant.",
  alternates: { canonical: "/verify" },
  openGraph: { title: "Verify Student Status or Certificate | SkillTek Institute", description: "Check a SkillTek student or certificate with the roll number. Free and instant.", url: "/verify", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};

// Reads the query string and live data; allow this segment to block.
export const instant = false;

type Result =
  | { kind: "idle" }
  | { kind: "invalid"; roll: string }
  | { kind: "limited" }
  | { kind: "error"; roll: string }
  | { kind: "notfound"; roll: string }
  | { kind: "found"; student: VerifiedStudent };

async function lookup(rawRoll: string | undefined): Promise<Result> {
  if (rawRoll === undefined || rawRoll.trim() === "") return { kind: "idle" };
  await connection();

  const roll = normalizeRollInput(rawRoll);
  if (!isValidRollFormat(roll)) return { kind: "invalid", roll };

  // Slow down anyone trying to walk through every roll number.
  const hdrs = await headers();
  const ip =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip") ||
    "unknown";
  if (!rateLimit(`verify:${ip}`, 20, 10 * 60_000).ok) return { kind: "limited" };

  try {
    const student = await findStudentByRoll(roll);
    return student ? { kind: "found", student } : { kind: "notfound", roll };
  } catch (error) {
    console.error("[verify] lookup failed:", error);
    return { kind: "error", roll };
  }
}

const STATUS_UI: Record<
  VerifyStatus,
  { label: string; note: string; card: string; pill: string }
> = {
  PASSOUT: {
    label: "Passout",
    note: "Course completed. A completion certificate with this roll number is genuine.",
    card: "border-emerald-400/30 bg-emerald-500/[0.06]",
    pill: "border-emerald-400/40 bg-emerald-500/15 text-emerald-700",
  },
  ACTIVE: {
    label: "Active",
    note: "Currently studying. No completion certificate has been issued yet.",
    card: "border-brand-400/30 bg-brand-500/[0.07]",
    pill: "border-brand-400/40 bg-brand-500/15 text-brand-600",
  },
  INACTIVE: {
    label: "Inactive",
    note: "Enrolled but temporarily on hold. No completion certificate has been issued yet.",
    card: "border-brand-200 bg-brand-50",
    pill: "border-slate-400 bg-white text-slate-900",
  },
  DROPOUT: {
    label: "Dropout",
    note: "Left before completing the course. Any completion certificate with this roll number is not valid.",
    card: "border-rose-400/30 bg-rose-500/[0.06]",
    pill: "border-rose-400/40 bg-rose-500/15 text-rose-700",
  },
};

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ roll?: string }>;
}) {
  const sp = await searchParams;
  const result = await lookup(typeof sp.roll === "string" ? sp.roll : undefined);
  const defaultRoll =
    result.kind === "found"
      ? result.student.rollNo
      : "roll" in result
        ? result.roll
        : "";

  return (
    <div>
      <Breadcrumbs trail={[["Verify status", "/verify"]]} />
      <PageHero
        eyebrow="Verification"
        title="Verify status"
        subtitle="Enter a roll number to check a student or a certificate."
      />

      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 py-14 lg:py-20"><div className="max-w-3xl">
        <Reveal>
          <div>
            {/* GET form: works without JavaScript and gives a shareable link
                (e.g. for a QR code printed on the certificate). */}
            <form action="/verify" method="get" className="flex flex-col gap-3 sm:flex-row">
              <label htmlFor="roll" className="sr-only">
                Roll number
              </label>
              <input
                id="roll"
                name="roll"
                defaultValue={defaultRoll}
                required
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                placeholder="Roll number"
                className="w-full flex-1 min-h-16 rounded-full border border-slate-400 bg-white px-7 text-xl text-slate-900 outline-none transition placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
              />
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center justify-center min-h-16 rounded-full bg-gradient-to-b from-brand-500 to-brand-700 px-10 text-lg font-semibold text-white transition hover:bg-brand-700 active:scale-[0.98]"
              >
                Check status
              </button>
            </form>
          </div>
        </Reveal>

        <div className="mt-8" aria-live="polite">
          {result.kind === "found" && <StatusCard student={result.student} />}

          {result.kind === "notfound" && (
            <Notice tone="rose" title="No student found">
              No SkillTek student has the roll number{" "}
              <span className="font-mono font-semibold text-slate-900">{result.roll}</span>.
              Check it and try again, or{" "}
              <Link
                href="/admissions#contact"
                className="font-medium text-brand-600 underline-offset-4 hover:underline"
              >
                contact us
              </Link>
              .
            </Notice>
          )}

          {result.kind === "invalid" && (
            <Notice tone="amber" title="Invalid roll number">
              Roll numbers use letters, numbers and dashes, for example SK-26-001-05.
            </Notice>
          )}

          {result.kind === "limited" && (
            <Notice tone="amber" title="Too many searches">
              Please wait a few minutes and try again.
            </Notice>
          )}

          {result.kind === "error" && (
            <Notice tone="amber" title="Verification is temporarily unavailable">
              Something went wrong on our side. Please try again shortly.
            </Notice>
          )}
        </div>
      </div></section>
    </div>
  );
}

function StatusCard({ student }: { student: VerifiedStudent }) {
  const ui = STATUS_UI[student.status];
  return (
    <div className={`rounded-2xl border p-6 sm:p-8 ${ui.card}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-semibold text-slate-700">
          Student status
        </p>
        <span className={`rounded-full border px-5 py-1 text-lg font-semibold ${ui.pill}`}>
          {ui.label}
        </span>
      </div>

      <h3 className="mt-5 text-4xl text-slate-900">{student.name}</h3>
      <p className="mt-1 font-mono text-xl text-slate-800">
        {student.rollNo}
      </p>
      {student.course && (
        <p className="mt-1 text-lg text-slate-700">
          {student.course}
          {student.courseCode ? ` (${student.courseCode})` : ""}
        </p>
      )}

      <p className="mt-5 border-t border-slate-200 pt-5 text-lg leading-relaxed text-slate-700">
        {/* The general note must not say "no certificate yet" above a list with one. */}
        {student.certificates.some((c) => c.completion) && student.status !== "DROPOUT" ? "Course completed. The completion certificate below is genuine." : ui.note}
      </p>
      {student.certificates.length > 0 && (
        <div className="mt-5 border-t border-slate-200 pt-5">
          <h4 className="text-lg font-semibold text-slate-900">Certificates from SkillTek</h4>
          <ul className="mt-2 space-y-1 text-lg text-slate-700">{student.certificates.map((c, i) => <li key={i} className="flex flex-wrap justify-between gap-x-6"><span>{c.title}</span><span>{formatDate(c.date)}</span></li>)}</ul>
        </div>
      )}
    </div>
  );
}

function Notice({
  tone,
  title,
  children,
}: {
  tone: "rose" | "amber";
  title: string;
  children: React.ReactNode;
}) {
  const styles =
    tone === "rose"
      ? "border-rose-400/30 bg-rose-500/[0.06]"
      : "border-brand-200 bg-brand-50";
  return (
    <div className={`rounded-2xl border p-6 ${styles}`}>
      <h3 className="text-2xl text-slate-900">{title}</h3>
      <p className="mt-1.5 text-lg leading-relaxed text-slate-700">{children}</p>
    </div>
  );
}
