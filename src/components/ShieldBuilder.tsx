"use client";

import { useEffect, useMemo, useState } from "react";
import { ASSETS } from "@/lib/assets";
import type { MarketsPayload } from "@/lib/hooks";
import { TIMEFRAME_LABEL, TIMEFRAME_ORDER, type Timeframe, type TouchEvent } from "@/lib/markets";
import {
  buildScenarios,
  chooseStrike,
  fmtNum,
  fmtPct,
  fmtUsd,
  quoteShield,
  timeLeft,
  type CoverageMode,
  type PerpPosition,
  type ShieldQuote,
} from "@/lib/shield";
import PriceRail from "./PriceRail";
import Scenarios from "./Scenarios";
import { Badge, Label, Notice, Segmented, Spinner, cx } from "./ui";

interface Option {
  timeframe: Timeframe;
  event: TouchEvent | null;
  quote: ShieldQuote | null;
}

export default function ShieldBuilder({
  position,
  mark,
  markets,
  marketsLoading,
  marketsError,
  onProtect,
  connected,
}: {
  position: PerpPosition | null;
  mark: number | null;
  markets: MarketsPayload | null;
  marketsLoading: boolean;
  marketsError: string | null;
  onProtect: (event: TouchEvent, quote: ShieldQuote) => void;
  connected: boolean;
}) {
  const [timeframe, setTimeframe] = useState<Timeframe>("week");
  const [coverage, setCoverage] = useState<"0.25" | "0.5" | "1">("1");
  const [breakeven, setBreakeven] = useState(false);
  const mode: CoverageMode = breakeven ? "breakeven" : "margin";

  const options: Option[] = useMemo(() => {
    return TIMEFRAME_ORDER.map((tf) => {
      const event = markets?.events?.[tf] ?? null;
      if (!event || !position || !mark) return { timeframe: tf, event, quote: null };
      const choice = chooseStrike(position, event, mark);
      const quote = choice ? quoteShield(position, choice, Number(coverage), mode) : null;
      return { timeframe: tf, event, quote };
    });
  }, [markets, position, mark, coverage, mode]);

  // Default to the shortest available timeframe that actually covers the liquidation price.
  const availableKey = options.map((o) => `${o.timeframe}:${o.quote?.choice.fit ?? "-"}`).join("|");
  useEffect(() => {
    const current = options.find((o) => o.timeframe === timeframe);
    if (current?.quote) return;
    const best =
      options.find((o) => o.quote?.choice.fit === "covered" && o.timeframe !== "day") ??
      options.find((o) => o.quote?.choice.fit === "covered") ??
      options.find((o) => o.quote);
    if (best) setTimeframe(best.timeframe);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableKey]);

  const selected = options.find((o) => o.timeframe === timeframe);
  const quote = selected?.quote ?? null;
  const event = selected?.event ?? null;
  const scenarios = quote && position && mark ? buildScenarios(position, quote, mark) : [];

  if (!position || !mark) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 text-center text-muted">
        <Spinner />
        <div className="text-sm">Loading live prices…</div>
      </div>
    );
  }

  const isLong = position.side === "long";
  const liqDistance = Math.abs(mark - position.liquidationPrice) / mark;
  const alreadyLiquidated = isLong ? mark <= position.liquidationPrice : mark >= position.liquidationPrice;
  const name = ASSETS[position.asset].marketName;

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <Label>Your risk</Label>
          <span className="text-[12px] text-faint">
            Liquidation is <span className="num text-ink">{fmtPct(liqDistance)}</span> away
          </span>
        </div>
        <div className="rounded-2xl border border-line bg-bg/40 px-4 pb-2 pt-3">
          <PriceRail
            side={position.side}
            mark={mark}
            entry={position.entryPrice}
            liquidation={position.liquidationPrice}
            trigger={quote?.choice.strike.price ?? null}
          />
        </div>
      </div>

      {alreadyLiquidated && (
        <Notice tone="red" title="This position would already be liquidated">
          The current price is past your liquidation price. Check your entry, leverage or liquidation values.
        </Notice>
      )}

      <div>
        <Label hint={markets ? `updated ${new Date(markets.fetchedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : undefined}>
          How long do you need cover?
        </Label>
        {marketsError && !markets && (
          <Notice tone="red" title="Protection markets unavailable">
            {marketsError}. Retrying automatically.
          </Notice>
        )}
        {!markets && !marketsError && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TIMEFRAME_ORDER.map((t) => (
              <div key={t} className="h-[104px] animate-pulse rounded-xl border border-line bg-panel-2/60" />
            ))}
          </div>
        )}
        {markets && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {options.map((o) => {
              const disabled = !o.quote;
              const active = o.timeframe === timeframe && !disabled;
              return (
                <button
                  key={o.timeframe}
                  type="button"
                  disabled={disabled}
                  onClick={() => setTimeframe(o.timeframe)}
                  className={cx(
                    "rounded-xl border p-3 text-left transition-all",
                    active ? "border-brand/60 bg-brand/[0.06] glow-brand" : "border-line bg-bg/40 hover:border-line-2",
                    disabled && "cursor-not-allowed opacity-45 hover:border-line",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold">{TIMEFRAME_LABEL[o.timeframe]}</span>
                    {o.quote?.choice.fit === "late" && <span className="h-1.5 w-1.5 rounded-full bg-amber" title="Partial cover" />}
                  </div>
                  {o.quote ? (
                    <>
                      <div className="num mt-2 text-[17px] font-semibold">{fmtUsd(o.quote.premiumUsd)}</div>
                      <div className="num text-[11.5px] text-muted">
                        at ${fmtNum(o.quote.choice.strike.price)} · {o.event ? timeLeft(o.event.closeTime) : ""}
                      </div>
                    </>
                  ) : (
                    <div className="mt-2 text-[12px] leading-snug text-faint">
                      {o.event ? "No strike fits this position" : "Not listed right now"}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <Label>Cover how much of your margin?</Label>
          <Segmented
            value={coverage}
            onChange={setCoverage}
            options={[
              { value: "0.25", label: "25%" },
              { value: "0.5", label: "50%" },
              { value: "1", label: "100%" },
            ]}
          />
        </div>
        <label className="flex h-[42px] cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-bg/40 px-3 text-[13px]">
          <input
            type="checkbox"
            checked={breakeven}
            onChange={(e) => setBreakeven(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-brand)]"
          />
          <span>
            Also refund the premium <span className="text-faint">(break-even)</span>
          </span>
        </label>
      </div>

      {markets && !quote && (
        <Notice tone="amber" title="No protection fits this position right now">
          There&apos;s no open {name} touch market on the right side of the current price. Try a different timeframe, or check
          back when new markets list (daily and weekly markets roll over automatically).
        </Notice>
      )}

      {quote && event && (
        <>
          <div className="rounded-2xl border border-line bg-panel-2 p-5">
            <div className="flex flex-wrap items-center gap-2">
              {quote.choice.fit === "covered" ? (
                <Badge tone="good">Covers your liquidation</Badge>
              ) : (
                <Badge tone="amber">Partial cover</Badge>
              )}
              <Badge>
                {TIMEFRAME_LABEL[event.timeframe]} · {timeLeft(event.closeTime)} left
              </Badge>
            </div>
            <p className="mt-3 text-[17px] leading-snug sm:text-[19px]">
              Pay <span className="num font-semibold">{fmtUsd(quote.premiumUsd)}</span>. If {name}{" "}
              {isLong ? "drops to" : "rises to"}{" "}
              <span className="num font-semibold text-brand">${fmtNum(quote.choice.strike.price)}</span> before expiry, you get{" "}
              <span className="num font-semibold text-gain">{fmtUsd(quote.payoutUsd)}</span>.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-ink/5 pt-4 text-[12px]">
              <div>
                <div className="text-faint">Cost / margin</div>
                <div className="num text-[14px] text-ink">{fmtPct(quote.premiumPctOfMargin)}</div>
              </div>
              <div>
                <div className="text-faint">Payout multiple</div>
                <div className="num text-[14px] text-ink">{(quote.payoutUsd / quote.premiumUsd).toFixed(1)}×</div>
              </div>
              <div>
                <div className="text-faint">Market odds</div>
                <div className="num text-[14px] text-ink">{quote.price < 0.01 ? "<1%" : fmtPct(quote.price, 0)}</div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {quote.choice.fit === "late" && (
              <Notice tone="amber" title="The nearest trigger is past your liquidation">
                No strike sits between the price and your liquidation, so a small wick can still liquidate you without paying
                out. This shield only fires at ${fmtNum(quote.choice.strike.price)}.
              </Notice>
            )}
            {quote.choice.fit === "covered" && quote.choice.gapToLiquidation > 0.01 && (
              <Notice tone="good" title="Bonus: it can pay even if you survive">
                The trigger (${fmtNum(quote.choice.strike.price)}) sits before your liquidation (${fmtNum(position.liquidationPrice)}),
                so a close call pays out too.
              </Notice>
            )}
            {quote.thinMarket && (
              <Notice tone="amber" title="Thin market">
                This strike trades lightly{quote.spread !== null ? ` (spread ${fmtPct(quote.spread, 0)})` : ""}. Your final price comes
                from a live Jupiter quote before you sign.
              </Notice>
            )}
            {quote.bumpedToMinimum && (
              <Notice title="Raised to the $5 minimum">
                Jupiter&apos;s smallest order is $5, so this shield pays {fmtUsd(quote.payoutUsd)} — more than you asked for.
              </Notice>
            )}
          </div>

          <div>
            <Label>What happens next</Label>
            <Scenarios scenarios={scenarios} />
          </div>

          <button
            type="button"
            disabled={!connected || alreadyLiquidated}
            onClick={() => onProtect(event, quote)}
            className="key h-[58px] w-full text-[16px]"
          >
            {connected ? <>Save this position <span className="num opacity-80">· {fmtUsd(quote.premiumUsd)}</span></> : "Connect a wallet to save this position"}
          </button>
          <p className="text-center text-[12px] leading-relaxed text-faint">
            Settles on Binance {ASSETS[position.asset].binance} 1-minute candles via Polymarket touch markets, traded on Solana
            through Jupiter. Estimates shown — the exact price is quoted before you sign.
          </p>
        </>
      )}
      {marketsLoading && !markets && <div className="sr-only">Loading</div>}
    </div>
  );
}
