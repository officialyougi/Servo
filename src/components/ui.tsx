"use client";

import type { ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = "md",
}: {
  value: T;
  options: { value: T; label: ReactNode; disabled?: boolean }[];
  onChange: (v: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div className="inline-flex w-full rounded-2xl border border-line bg-panel-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cx(
            "flex-1 rounded-lg font-medium transition-colors",
            size === "sm" ? "px-2 py-1.5 text-[13px]" : "px-3 py-2 text-sm",
            value === o.value ? "bg-panel text-ink shadow-[0_1px_0_var(--color-line-2),0_0_0_1px_var(--color-line-2)]" : "text-muted hover:text-ink",
            o.disabled && "cursor-not-allowed opacity-40 hover:text-muted",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

type Tone = "brand" | "good" | "amber" | "red" | "neutral";

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    brand: "bg-brand/10 text-brand border-brand/25",
    good: "bg-gain/10 text-gain border-gain/25",
    amber: "bg-amber/10 text-amber border-amber/30",
    red: "bg-loss/10 text-loss border-loss/25",
    neutral: "bg-ink/[0.04] text-muted border-line-2",
  };
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", tones[tone])}>
      {children}
    </span>
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <span className="text-[12px] font-medium uppercase tracking-wider text-muted">{children}</span>
      {hint && <span className="text-[12px] text-faint">{hint}</span>}
    </div>
  );
}

export function NumberField({
  value,
  onChange,
  prefix,
  suffix,
  step = "any",
  placeholder,
}: {
  value: number | "";
  onChange: (v: number | "") => void;
  prefix?: string;
  suffix?: ReactNode;
  step?: string;
  placeholder?: string;
}) {
  return (
    <div className="flex h-12 items-center rounded-xl border border-line bg-panel px-3 shadow-[inset_0_1px_2px_rgba(20,18,16,0.04)] focus-within:border-brand focus-within:shadow-[0_0_0_3px_rgba(224,38,44,0.12)]">
      {prefix && <span className="mr-1 text-muted">{prefix}</span>}
      <input
        type="number"
        inputMode="decimal"
        step={step}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        className="num w-full min-w-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
      />
      {suffix && <span className="ml-2 shrink-0 text-sm text-muted">{suffix}</span>}
    </div>
  );
}

export function Notice({ tone = "neutral", title, children }: { tone?: Tone; title?: ReactNode; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    brand: "border-brand/25 bg-brand/[0.05]",
    good: "border-gain/25 bg-gain/[0.06]",
    amber: "border-amber/30 bg-amber/[0.07]",
    red: "border-loss/30 bg-loss/[0.06]",
    neutral: "border-line bg-panel-2",
  };
  const dot: Record<Tone, string> = { brand: "bg-brand", good: "bg-gain", amber: "bg-amber", red: "bg-loss", neutral: "bg-muted" };
  return (
    <div className={cx("flex gap-3 rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed", tones[tone])}>
      <span className={cx("mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full", dot[tone])} />
      <div className="text-muted">
        {title && <div className="mb-0.5 font-semibold text-ink">{title}</div>}
        {children}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("animate-spin", className)} viewBox="0 0 24 24" fill="none" width="16" height="16">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
