"use client";

import { fmtUsd, type Scenario } from "@/lib/shield";
import { cx } from "./ui";

const tone = (n: number) => (n > 0.004 ? "text-gain" : n < -0.004 ? "text-loss" : "text-ink");

export default function Scenarios({ scenarios }: { scenarios: Scenario[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <div className="hidden grid-cols-[1fr_auto_auto] gap-x-4 border-b border-line bg-ink/[0.02] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-faint sm:grid">
        <span>If this happens…</span>
        <span className="w-[86px] text-right">No shield</span>
        <span className="w-[86px] text-right">With Servo</span>
      </div>
      {scenarios.map((s, i) => (
        <div
          key={s.key}
          className={cx(
            "px-4 py-3.5 sm:grid sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-x-4",
            i > 0 && "border-t border-line",
          )}
        >
          <div className="min-w-0">
            <div className="text-[14px] font-medium leading-snug">{s.title}</div>
            <div className="mt-0.5 text-[12.5px] leading-snug text-muted">{s.detail}</div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:contents">
            <div className="rounded-lg bg-ink/[0.03] px-3 py-2 sm:w-[86px] sm:bg-transparent sm:p-0 sm:text-right">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-faint sm:hidden">No shield</div>
              <div className={cx("num text-[14px]", tone(s.netWithoutShield))}>{fmtUsd(s.netWithoutShield, { sign: true })}</div>
            </div>
            <div className="rounded-lg bg-brand/[0.05] px-3 py-2 sm:w-[86px] sm:bg-transparent sm:p-0 sm:text-right">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-faint sm:hidden">With Servo</div>
              <div className={cx("num text-[15px] font-semibold", tone(s.net))}>{fmtUsd(s.net, { sign: true })}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
