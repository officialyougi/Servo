import type { AssetSymbol } from "./assets";
import type { Strike, TouchEvent } from "./markets";

export type Side = "long" | "short";

export interface PerpPosition {
  id: string;
  source: "manual" | "jupiter";
  asset: AssetSymbol;
  side: Side;
  entryPrice: number;
  liquidationPrice: number;
  /** Margin / collateral at risk, USD */
  marginUsd: number;
  /** Position notional, USD */
  sizeUsd: number;
  /** Optional on-chain address (Jupiter Perps position account) */
  address?: string;
}

/** Jupiter's prediction fee grows with size and peaks at 50¢. Calibrated on their docs example
 * (100 contracts @ $0.25 → $1.32 fee). Used only for previews; the real fee comes from the quote. */
export const FEE_RATE = 0.07;
export const MIN_ORDER_USD = 5;

export function estimateFee(contracts: number, price: number): number {
  return FEE_RATE * contracts * price * (1 - price);
}

export function costForContracts(contracts: number, price: number): number {
  return contracts * price + estimateFee(contracts, price);
}

/** Inverse of costForContracts: how many contracts a USD deposit buys. */
export function contractsForDeposit(depositUsd: number, price: number): number {
  const perContract = price * (1 + FEE_RATE * (1 - price));
  return perContract > 0 ? depositUsd / perContract : 0;
}

/** Rough maintenance-margin-aware liquidation estimate for manual entry. */
export function estimateLiquidation(side: Side, entry: number, leverage: number, mmr = 0.005): number {
  if (!(entry > 0) || !(leverage > 1)) return 0;
  return side === "long" ? entry * (1 - 1 / leverage + mmr) : entry * (1 + 1 / leverage - mmr);
}

export type Fit =
  /** Trigger sits between the current price and liquidation: pays out at or before liquidation. */
  | "covered"
  /** Only strikes beyond the liquidation price exist: pays only if price keeps going. */
  | "late";

export interface StrikeChoice {
  strike: Strike;
  fit: Fit;
  /** Distance from current price to the trigger, as a fraction of price. */
  triggerDistance: number;
  /** Distance between trigger and liquidation, as a fraction of price. */
  gapToLiquidation: number;
}

/**
 * Choose the touch strike that best protects a position.
 * Long  → "↓ K" strikes. Prefer the lowest K that is still ≥ liquidation (fires at/before liq, cheapest).
 * Short → "↑ K" strikes. Prefer the highest K that is still ≤ liquidation.
 * If no strike is on the safe side, fall back to the nearest strike beyond liquidation ("late").
 */
export function chooseStrike(position: PerpPosition, event: TouchEvent, markPrice: number): StrikeChoice | null {
  const isLong = position.side === "long";
  const liq = position.liquidationPrice;
  const usable = event.strikes.filter(
    (s) =>
      s.direction === (isLong ? "down" : "up") &&
      s.buyYes !== null &&
      s.buyYes < 0.99 &&
      (isLong ? s.price < markPrice : s.price > markPrice),
  );
  if (usable.length === 0) return null;

  const covered = usable.filter((s) => (isLong ? s.price >= liq : s.price <= liq));
  let strike: Strike;
  let fit: Fit;
  if (covered.length > 0) {
    strike = isLong
      ? covered.reduce((a, b) => (b.price < a.price ? b : a))
      : covered.reduce((a, b) => (b.price > a.price ? b : a));
    fit = "covered";
  } else {
    strike = isLong
      ? usable.reduce((a, b) => (b.price > a.price ? b : a))
      : usable.reduce((a, b) => (b.price < a.price ? b : a));
    fit = "late";
  }
  return {
    strike,
    fit,
    triggerDistance: Math.abs(markPrice - strike.price) / markPrice,
    gapToLiquidation: Math.abs(strike.price - liq) / markPrice,
  };
}

export type CoverageMode = "margin" | "breakeven";

export interface ShieldQuote {
  choice: StrikeChoice;
  price: number; // per-contract YES price
  contracts: number; // = payout in USD if triggered
  payoutUsd: number;
  premiumUsd: number; // estimated total cost incl. fee
  feeUsd: number;
  premiumPctOfMargin: number;
  /** True when we had to raise the size to meet Jupiter's $5 minimum. */
  bumpedToMinimum: boolean;
  spread: number | null; // (ask-bid)/ask
  thinMarket: boolean;
}

/**
 * Size a shield. `coverage` is the fraction of margin to protect (0–1).
 * "breakeven" sizes the payout to cover margin AND the premium itself, so a liquidation nets ~zero.
 */
export function quoteShield(
  position: PerpPosition,
  choice: StrikeChoice,
  coverage: number,
  mode: CoverageMode = "margin",
): ShieldQuote | null {
  const p = choice.strike.buyYes;
  if (p === null || p <= 0 || p >= 1) return null;
  const target = Math.max(0, position.marginUsd * coverage);
  const perContract = p * (1 + FEE_RATE * (1 - p));
  let contracts =
    mode === "breakeven" ? (perContract < 1 ? target / (1 - perContract) : Infinity) : target;
  if (!Number.isFinite(contracts) || contracts <= 0) return null;

  let premium = costForContracts(contracts, p);
  let bumped = false;
  if (premium < MIN_ORDER_USD) {
    contracts = contractsForDeposit(MIN_ORDER_USD, p);
    premium = MIN_ORDER_USD;
    bumped = true;
  }
  const fee = estimateFee(contracts, p);
  const bid = choice.strike.sellYes;
  const spread = bid !== null ? Math.max(0, (p - bid) / p) : null;
  return {
    choice,
    price: p,
    contracts,
    payoutUsd: contracts,
    premiumUsd: premium,
    feeUsd: fee,
    premiumPctOfMargin: position.marginUsd > 0 ? premium / position.marginUsd : 0,
    bumpedToMinimum: bumped,
    spread,
    thinMarket: (spread !== null && spread > 0.25) || choice.strike.volume < 500,
  };
}

export interface Scenario {
  key: string;
  title: string;
  detail: string;
  perpPnl: number;
  shieldPnl: number; // payout minus premium
  net: number;
  netWithoutShield: number;
}

function perpPnlAt(position: PerpPosition, markPrice: number, price: number): number {
  const move = (price - markPrice) / markPrice;
  return (position.side === "long" ? move : -move) * position.sizeUsd;
}

/** Plain-language outcomes, mirroring how a trader actually experiences the trade. */
export function buildScenarios(position: PerpPosition, quote: ShieldQuote, markPrice: number): Scenario[] {
  const isLong = position.side === "long";
  const K = quote.choice.strike.price;
  const L = position.liquidationPrice;
  const loss = -position.marginUsd;
  const premium = quote.premiumUsd;
  const payout = quote.payoutUsd;
  const favourable = markPrice * (isLong ? 1.1 : 0.9);
  const out: Scenario[] = [];

  const win = perpPnlAt(position, markPrice, favourable);
  out.push({
    key: "win",
    title: `${position.asset} moves 10% your way`,
    detail: "No wick. The shield expires unused — that's the cost of insurance.",
    perpPnl: win,
    shieldPnl: -premium,
    net: win - premium,
    netWithoutShield: win,
  });

  if (quote.choice.fit === "covered") {
    out.push({
      key: "wick",
      title: `Wick to $${fmtNum(L)} liquidates you, then price recovers`,
      detail: "Your margin is gone, but the shield fires on the way down and pays out.",
      perpPnl: loss,
      shieldPnl: payout - premium,
      net: loss + payout - premium,
      netWithoutShield: loss,
    });
    const between = isLong ? K > L * 1.0005 : K < L * 0.9995;
    if (between) {
      out.push({
        key: "close",
        title: `Price tags $${fmtNum(K)} but you survive`,
        detail: "The trigger sits before your liquidation, so a close call still pays you.",
        perpPnl: 0,
        shieldPnl: payout - premium,
        net: payout - premium,
        netWithoutShield: 0,
      });
    }
  } else {
    out.push({
      key: "wick",
      title: `Wick to $${fmtNum(L)} liquidates you`,
      detail: `No strike exists between price and your liquidation, so this shield only fires at $${fmtNum(K)}.`,
      perpPnl: loss,
      shieldPnl: -premium,
      net: loss - premium,
      netWithoutShield: loss,
    });
    out.push({
      key: "crash",
      title: `Price crashes through $${fmtNum(K)}`,
      detail: "A deeper move triggers the shield and pays out.",
      perpPnl: loss,
      shieldPnl: payout - premium,
      net: loss + payout - premium,
      netWithoutShield: loss,
    });
  }
  return out;
}

export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  const d = abs >= 1000 ? 0 : abs >= 100 ? 1 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: d });
}

export function fmtUsd(n: number, opts: { sign?: boolean } = {}): string {
  if (!Number.isFinite(n)) return "—";
  const s = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = n < 0 ? "−" : opts.sign && n > 0 ? "+" : "";
  return `${sign}$${s}`;
}

export function fmtPct(f: number, digits = 1): string {
  if (!Number.isFinite(f)) return "—";
  return `${(f * 100).toFixed(digits)}%`;
}

export function timeLeft(closeTime: number, nowSec = Date.now() / 1000): string {
  const s = Math.max(0, closeTime - nowSec);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d >= 2) return `${d} days`;
  if (d === 1) return `1 day ${h}h`;
  if (h >= 1) return `${h}h ${m}m`;
  return `${m}m`;
}
