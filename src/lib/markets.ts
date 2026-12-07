import type { AssetSymbol } from "./assets";

/** How long a shield lasts — mirrors the touch-market families Polymarket lists. */
export type Timeframe = "day" | "week" | "month" | "year";

export const TIMEFRAME_LABEL: Record<Timeframe, string> = {
  day: "Today",
  week: "This week",
  month: "This month",
  year: "This year",
};

export const TIMEFRAME_ORDER: Timeframe[] = ["day", "week", "month", "year"];

export type Direction = "down" | "up";

/** A single strike inside a touch event, e.g. "↓ 50" = "SOL trades at or below $50". */
export interface Strike {
  marketId: string;
  direction: Direction;
  price: number;
  /** Cost to buy one YES contract, in USD (0–1). Null when no ask. */
  buyYes: number | null;
  /** What one YES contract can be sold for right now, in USD. */
  sellYes: number | null;
  volume: number;
  closeTime: number; // unix seconds
}

export interface TouchEvent {
  eventId: string;
  asset: AssetSymbol;
  title: string;
  timeframe: Timeframe;
  closeTime: number; // unix seconds
  strikes: Strike[];
}

/** Raw market object as returned by Jupiter Prediction API (fields we use). */
export interface RawMarket {
  marketId: string;
  title: string;
  status: string;
  result: string | null;
  closeTime: number;
  pricing?: {
    buyYesPriceUsd?: number | null;
    sellYesPriceUsd?: number | null;
    volume?: number | null;
  } | null;
}

export interface RawEvent {
  eventId: string;
  metadata: { title: string; closeTime: string };
}

const STRIKE_RE = /^\s*([↓↑])\s*([\d,]+(?:\.\d+)?)\s*$/;

export function parseStrikeTitle(title: string): { direction: Direction; price: number } | null {
  const m = STRIKE_RE.exec(title);
  if (!m) return null;
  const price = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(price) || price <= 0) return null;
  return { direction: m[1] === "↓" ? "down" : "up", price };
}

/**
 * Classify a "What price will X hit ..." title into a timeframe.
 *  - "... hit on December 6?"            -> day
 *  - "... hit November 30-December 6?"   -> week
 *  - "... hit in December?"              -> month
 *  - "... hit in 2026?"                  -> year
 */
export function classifyTimeframe(title: string): Timeframe | null {
  const t = title.trim();
  if (/hit on [A-Z][a-z]+ \d{1,2}\??$/.test(t)) return "day";
  if (/hit in \d{4}\??$/.test(t)) return "year";
  if (/hit in [A-Z][a-z]+\??$/.test(t)) return "month";
  if (/hit [A-Z][a-z]+ \d{1,2}\s*[-–]\s*([A-Z][a-z]+ )?\d{1,2}\??$/.test(t)) return "week";
  return null;
}

export function isTouchEventFor(title: string, marketName: string): boolean {
  return new RegExp(`^What price will ${marketName} hit\\b`).test(title.trim());
}

const micro = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) || v <= 0 ? null : v / 1_000_000;

export function normalizeMarkets(markets: RawMarket[]): Strike[] {
  const out: Strike[] = [];
  for (const m of markets) {
    if (m.status !== "open" || m.result) continue;
    const parsed = parseStrikeTitle(m.title);
    if (!parsed) continue;
    out.push({
      marketId: m.marketId,
      direction: parsed.direction,
      price: parsed.price,
      buyYes: micro(m.pricing?.buyYesPriceUsd),
      sellYes: micro(m.pricing?.sellYesPriceUsd),
      volume: Number(m.pricing?.volume ?? 0) || 0,
      closeTime: m.closeTime,
    });
  }
  return out.sort((a, b) => a.price - b.price);
}

export function buildTouchEvent(
  asset: AssetSymbol,
  ev: RawEvent,
  markets: RawMarket[],
): TouchEvent | null {
  const timeframe = classifyTimeframe(ev.metadata.title);
  if (!timeframe) return null;
  const closeTime = Math.floor(new Date(ev.metadata.closeTime).getTime() / 1000);
  if (!Number.isFinite(closeTime)) return null;
  return {
    eventId: ev.eventId,
    asset,
    title: ev.metadata.title,
    timeframe,
    closeTime,
    strikes: normalizeMarkets(markets),
  };
}

/**
 * Keep the soonest still-open event per timeframe (e.g. today's daily, this week's weekly).
 * Events closing within `minLeadSeconds` are dropped — too close to expiry to be useful.
 */
export function pickCurrentEvents(
  events: TouchEvent[],
  nowSec: number,
  minLeadSeconds = 4 * 60 * 60,
): Partial<Record<Timeframe, TouchEvent>> {
  const out: Partial<Record<Timeframe, TouchEvent>> = {};
  for (const ev of events) {
    if (ev.closeTime - nowSec < minLeadSeconds) continue;
    if (ev.strikes.length === 0) continue;
    const cur = out[ev.timeframe];
    if (!cur || ev.closeTime < cur.closeTime) out[ev.timeframe] = ev;
  }
  return out;
}
