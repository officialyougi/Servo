"use client";

import { ASSET_LIST, type AssetSymbol } from "@/lib/assets";
import { estimateLiquidation, fmtNum, fmtUsd, type PerpPosition, type Side } from "@/lib/shield";
import { Label, NumberField, Segmented, cx } from "./ui";

export interface Draft {
  asset: AssetSymbol;
  side: Side;
  margin: number | "";
  leverage: number | "";
  entry: number | "";
  liqOverride: number | "" | null;
}

export const DEFAULT_DRAFT: Draft = {
  asset: "SOL",
  side: "long",
  margin: 100,
  leverage: 10,
  entry: "",
  liqOverride: null,
};

export function draftToPosition(d: Draft, markPrice: number | null): PerpPosition | null {
  const entry = d.entry === "" ? markPrice ?? 0 : d.entry;
  const lev = d.leverage === "" ? 0 : d.leverage;
  const margin = d.margin === "" ? 0 : d.margin;
  if (!(entry > 0) || !(lev >= 1.1) || !(margin > 0)) return null;
  const est = estimateLiquidation(d.side, entry, lev);
  const liq = d.liqOverride !== null && d.liqOverride !== "" && d.liqOverride > 0 ? d.liqOverride : est;
  if (!(liq > 0)) return null;
  return {
    id: "manual",
    source: "manual",
    asset: d.asset,
    side: d.side,
    entryPrice: entry,
    liquidationPrice: liq,
    marginUsd: margin,
    sizeUsd: margin * lev,
  };
}

export default function PositionForm({
  draft,
  onChange,
  prices,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  prices: Partial<Record<AssetSymbol, number>>;
}) {
  const mark = prices[draft.asset] ?? null;
  const entry = draft.entry === "" ? mark : draft.entry;
  const lev = draft.leverage === "" ? 0 : draft.leverage;
  const est = entry && lev > 1 ? estimateLiquidation(draft.side, entry, lev) : 0;
  const set = (p: Partial<Draft>) => onChange({ ...draft, ...p });
  const size = (draft.margin || 0) * (lev || 0);

  return (
    <div className="space-y-5">
      <div>
        <Label>Market</Label>
        <div className="grid grid-cols-3 gap-2">
          {ASSET_LIST.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => set({ asset: a, entry: "", liqOverride: null })}
              className={cx(
                "rounded-xl border px-3 py-2.5 text-left transition-colors",
                draft.asset === a ? "border-brand/50 bg-brand/[0.06]" : "border-line bg-bg/40 hover:border-line-2",
              )}
            >
              <div className="text-sm font-semibold">{a}-PERP</div>
              <div className="num text-[12px] text-muted">{prices[a] ? `$${fmtNum(prices[a]!)}` : "…"}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label>Direction</Label>
        <Segmented
          value={draft.side}
          onChange={(v) => set({ side: v, liqOverride: null })}
          options={[
            { value: "long", label: <span className={draft.side === "long" ? "text-gain font-semibold" : ""}>Long ↑</span> },
            { value: "short", label: <span className={draft.side === "short" ? "text-loss font-semibold" : ""}>Short ↓</span> },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Margin</Label>
          <NumberField value={draft.margin} onChange={(v) => set({ margin: v })} prefix="$" placeholder="100" />
        </div>
        <div>
          <Label>Leverage</Label>
          <NumberField value={draft.leverage} onChange={(v) => set({ leverage: v, liqOverride: null })} suffix="×" placeholder="10" />
        </div>
      </div>
      <input
        type="range"
        min={2}
        max={50}
        step={1}
        value={typeof draft.leverage === "number" ? Math.min(50, Math.max(2, draft.leverage)) : 10}
        onChange={(e) => set({ leverage: Number(e.target.value), liqOverride: null })}
        className="-mt-2 w-full accent-[var(--color-brand)]"
        aria-label="Leverage"
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label hint={draft.entry !== "" && mark ? <button className="text-brand hover:underline" onClick={() => set({ entry: "", liqOverride: null })}>use market</button> : undefined}>
            Entry price
          </Label>
          <NumberField
            value={draft.entry}
            onChange={(v) => set({ entry: v, liqOverride: null })}
            prefix="$"
            placeholder={mark ? fmtNum(mark) : "—"}
          />
        </div>
        <div>
          <Label hint={draft.liqOverride !== null ? <button className="text-brand hover:underline" onClick={() => set({ liqOverride: null })}>auto</button> : "auto"}>
            Liquidation
          </Label>
          <NumberField
            value={draft.liqOverride === null ? (est ? Number(est.toFixed(est > 1000 ? 0 : 2)) : "") : draft.liqOverride}
            onChange={(v) => set({ liqOverride: v })}
            prefix="$"
          />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-line bg-bg/40 px-3.5 py-2.5 text-[13px]">
        <span className="text-muted">Position size</span>
        <span className="num font-medium">{fmtUsd(size)}</span>
      </div>
      <p className="text-[12px] leading-relaxed text-faint">
        Tip: paste the exact liquidation price from your exchange (Jupiter, Drift, Binance, Bybit…). Servo works with a perp
        on any venue.
      </p>
    </div>
  );
}
