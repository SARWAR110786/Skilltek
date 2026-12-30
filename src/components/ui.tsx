import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { cn } from "@/lib/utils";
import { PasswordInput } from "@/components/password-input";
import { SortableTable } from "@/components/sortable-table";

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200 bg-white",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pb-3 pt-4">
      <div className="min-w-0 flex-1 basis-40">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="card-action min-w-0">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.015em] text-slate-900 sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-slate-600">{subtitle}</p>}
      </div>
      {action && <div className="page-action flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

/**
 * The buttons of a page, always in the same places: the main action last (on the right),
 * up to two others before it, and anything more inside a More menu. On a phone the main
 * action is first, in full width, and the others share one row under it.
 */
export function HeaderActions({ primary, children }: { primary?: ReactNode; children?: ReactNode }) {
  return (
    <div className="hdr-actions">
      {primary && <div className="hdr-primary">{primary}</div>}
      {children && <div className="hdr-other">{children}</div>}
    </div>
  );
}

/** A link that looks like a button: for actions that open another page. */
export const linkButton = {
  primary: "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-center text-base font-semibold leading-tight text-white transition-colors hover:bg-brand-700 sm:whitespace-nowrap",
  secondary: "btn-row",
};

/** The search and filters of a list, in one row above it. On a phone they stack, in full width. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("toolbar", className)}>{children}</div>;
}

type BadgeTone = "gray" | "green" | "red" | "amber" | "blue" | "brand";
const badgeTones: Record<BadgeTone, string> = {
  gray: "text-slate-600",
  green: "text-emerald-800",
  red: "text-rose-700",
  amber: "text-brand-700",
  blue: "text-sky-800",
  brand: "text-slate-700",
};

export function Badge({
  children,
  tone = "gray",
}: {
  children: ReactNode;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[15px] font-semibold leading-snug sm:whitespace-nowrap",
        badgeTones[tone],
      )}
    >
      {tone !== "brand" && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-current" />}
      {typeof children === "string" && /^[A-Z][A-Z_]{2,}$/.test(children) ? children.charAt(0) + children.slice(1).toLowerCase().replace(/_/g, " ") : children}
    </span>
  );
}

type AlertTone = "success" | "error" | "info";
const alertTones: Record<AlertTone, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  error: "border-rose-200 bg-rose-50 text-rose-700",
  info: "border-sky-200 bg-sky-50 text-sky-800",
};

export function Alert({
  tone = "info",
  children,
}: {
  tone?: AlertTone;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-4 flex items-center gap-2 rounded-xl border px-4 py-3 font-medium",
        alertTones[tone],
      )}
    >
      {tone === "success" && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M21.8 10A10 10 0 1 1 17 3.3" />
          <path d="m9 11 3 3L22 4" />
        </svg>
      )}
      <div>{children}</div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: BadgeTone;
}) {
  return (
    <Card className="stat flex min-w-0 flex-col px-4 py-3.5 sm:px-5 sm:py-4">
      <p className="text-[15px] text-slate-600">{label}</p>
      <p className="mt-1 break-words text-[clamp(22px,2vw,28px)] font-semibold leading-tight tracking-[-0.01em] text-slate-900 tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[15px] text-slate-500">{hint}</p>}
    </Card>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: "bg-brand-600 text-white hover:bg-brand-700",
    secondary: "bg-white text-slate-700 border border-slate-300 hover:border-brand-400 hover:text-brand-700",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
    ghost: "text-slate-600 hover:bg-slate-100",
  };
  const sizes = {
    sm: "min-h-10 px-3.5 py-1.5 text-[15px]",
    md: "min-h-11 px-4 py-2 text-base",
  };
  const classes = cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg text-center font-semibold leading-tight sm:whitespace-nowrap transition-colors active:brightness-95 disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
  // Submit buttons lock while their form is saving (prevents double submits).
  if (props.type === "submit") {
    return (
      <PendingSubmitButton className={classes} {...props}>
        {children}
      </PendingSubmitButton>
    );
  }
  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}

/** Every box has a limit, so nobody can type a 5,000-letter name or a 40-digit phone number. A form can still set its own. */
const PHONE = /phone|whatsapp|mobile/i;
function limits(p: InputHTMLAttributes<HTMLInputElement>): InputHTMLAttributes<HTMLInputElement> {
  const type = p.type ?? "text";
  if (type === "number") return { min: 0, max: 9999999, ...p };
  if (type === "tel" || PHONE.test(String(p.name ?? ""))) return { maxLength: 20, inputMode: "tel", pattern: "[0-9+\\(\\)\\-\\s]{7,20}", title: "Digits only, 7 to 20, like 0300 1234567", ...p };
  const max = ({ email: 120, password: 72, search: 100, url: 300 } as Record<string, number>)[type] ?? 200;
  return ["text", "email", "password", "search", "url"].includes(type) ? { maxLength: max, ...p } : p;
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  props = limits(props);
  const Box = props.type === "password" ? PasswordInput : "input";
  return (
    <Box
      className={cn(
        "min-h-11 w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2 text-base text-slate-900 outline-none transition focus:border-brand-500 focus:ring-3 focus:ring-brand-200 placeholder:text-slate-400",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  props = { maxLength: 2000, ...props };
  return (
    <textarea
      className={cn(
        "min-h-11 w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2 text-base text-slate-900 outline-none transition focus:border-brand-500 focus:ring-3 focus:ring-brand-200 placeholder:text-slate-400",
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "min-h-11 w-full rounded-lg border border-slate-400/70 bg-white px-3.5 py-2 text-base text-slate-900 outline-none transition focus:border-brand-500 focus:ring-3 focus:ring-brand-200",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Field({
  label,
  children,
  hint,
  required,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold text-slate-800">
        {label}
        {required && (
          <span className="ml-0.5 text-rose-600" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {children}
      {hint && <span className="mt-1 block text-sm text-slate-500">{hint}</span>}
    </label>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
      <p className="font-display text-xl text-slate-900">{title}</p>
      {description && (
        <p className="mt-1 text-slate-500">{description}</p>
      )}
    </div>
  );
}

/** Shared table; every column heading sorts ascending / descending. */
export function Table({
  head,
  children,
  wide,
  main,
  side,
}: {
  head: ReactNode[];
  children: ReactNode;
  /** The cells are wide (buttons, long names): change to cards earlier. */
  wide?: boolean;
  /** On a phone: the column that names the row, and the one shown at its right (-1 for none). */
  main?: number;
  side?: number;
}) {
  return <SortableTable head={head} wide={wide} main={main} side={side}>{children}</SortableTable>;
}
