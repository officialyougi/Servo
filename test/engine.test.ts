import { describe, expect, it } from "vitest";
import {
  buildTouchEvent,
  classifyTimeframe,
  parseStrikeTitle,
  pickCurrentEvents,
  type RawMarket,
} from "../src/lib/markets";
import {
  buildScenarios,
  chooseStrike,
  costForContracts,
  estimateFee,
  estimateLiquidation,
  quoteShield,
  type PerpPosition,
} from "../src/lib/shield";

// Live snapshot of "What price will Solana hit in December?" captured from Jupiter on 7 Dec 2026.
const row = (id: string, title: string, status: string, result: string | null, buy: number, sell: number, vol: number): RawMarket => ({
  marketId: id, title, status, result, closeTime: 1798779600,
  pricing: { buyYesPriceUsd: buy, sellYesPriceUsd: sell, volume: vol },
});
const SOL_DEC: RawMarket[] = [
  row("POLY-7580710", "↑ 70", "open", null, 650000, 480000, 3742),
  row("POLY-7494928", "↓ 50", "open", null, 500000, 470000, 15903),
  row("POLY-7494923", "↑ 80", "open", null, 290000, 200000, 10867),
  row("POLY-7494930", "↓ 40", "open", null, 214000, 161000, 8369),
  row("POLY-7494931", "↓ 30", "open", null, 114000, 22000, 17093),
  row("POLY-7494933", "↓ 20", "open", null, 64000, 10000, 1542),
  row("POLY-7494926", "↓ 60", "closed", "yes", 0, 0, 3543),
];
const BTC_DEC: RawMarket[] = [
  row("POLY-7612069", "↓ 42,500", "open", null, 727000, 726000, 14307),
  row("POLY-7494893", "↓ 40,000", "open", null, 527000, 513000, 230268),
  row("POLY-7494894", "↓ 37,500", "open", null, 391000, 383000, 186547),
  row("POLY-7612072", "↑ 50,000", "open", null, 720000, 710000, 10942),
  row("POLY-7580708", "↑ 52,500", "open", null, 570000, 560000, 96612),
];

describe("parsing", () => {
  it("parses strike titles", () => {
    expect(parseStrikeTitle("↓ 42,500")).toEqual({ direction: "down", price: 42500 });
    expect(parseStrikeTitle("↑ 1,000,000")).toEqual({ direction: "up", price: 1000000 });
    expect(parseStrikeTitle("Yes")).toBeNull();
  });
  it("classifies timeframes", () => {
    expect(classifyTimeframe("What price will Solana hit on December 6?")).toBe("day");
    expect(classifyTimeframe("What price will Solana hit November 30-December 6?")).toBe("week");
    expect(classifyTimeframe("What price will Solana hit December 7-13?")).toBe("week");
    expect(classifyTimeframe("What price will Solana hit in December?")).toBe("month");
    expect(classifyTimeframe("What price will Solana hit in 2026?")).toBe("year");
    expect(classifyTimeframe("When will Solana hit $150?")).toBeNull();
  });
  it("drops closed markets and sorts strikes", () => {
    const ev = buildTouchEvent("SOL", { eventId: "POLY-1488036", metadata: { title: "What price will Solana hit in December?", closeTime: "2027-01-01T05:00:00Z" } }, SOL_DEC)!;
    expect(ev.strikes.map((s) => s.price)).toEqual([20, 30, 40, 50, 70, 80]);
    expect(ev.strikes.find((s) => s.price === 50)!.buyYes).toBeCloseTo(0.5);
  });
  it("picks the soonest open event per timeframe", () => {
    const mk = (id: string, title: string, close: string) =>
      buildTouchEvent("SOL", { eventId: id, metadata: { title, closeTime: close } }, SOL_DEC)!;
    const evs = [
      mk("a", "What price will Solana hit in 2026?", "2027-01-01T05:00:00Z"),
      mk("b", "What price will Solana hit in December?", "2027-01-01T05:00:00Z"),
      mk("c", "What price will Solana hit December 7-13?", "2026-12-14T05:00:00Z"),
      mk("d", "What price will Solana hit December 14-20?", "2026-12-21T05:00:00Z"),
      mk("e", "What price will Solana hit on December 6?", "2026-12-07T05:00:00Z"),
    ];
    const now = Date.parse("2026-12-07T06:00:00Z") / 1000;
    const picked = pickCurrentEvents(evs, now);
    expect(picked.week?.eventId).toBe("c");
    expect(picked.day).toBeUndefined(); // already closed
    expect(picked.month?.eventId).toBe("b");
  });

  it("skips events that close within 4 hours", () => {
    const mk = (id: string, title: string, close: string) =>
      buildTouchEvent("SOL", { eventId: id, metadata: { title, closeTime: close } }, SOL_DEC)!;
    const evs = [
      mk("w", "What price will Solana hit November 30-December 6?", "2026-12-07T05:00:00Z"),
      mk("d", "What price will Solana hit on December 6?", "2026-12-07T05:00:00Z"),
    ];
    const now = Date.parse("2026-12-07T02:30:00Z") / 1000; // 2.5h before close
    const picked = pickCurrentEvents(evs, now);
    expect(picked.week).toBeUndefined();
    expect(picked.day).toBeUndefined();
  });
});

describe("shield engine", () => {
  const solEvent = buildTouchEvent("SOL", { eventId: "POLY-1488036", metadata: { title: "What price will Solana hit in December?", closeTime: "2027-01-01T05:00:00Z" } }, SOL_DEC)!;
  const btcEvent = buildTouchEvent("BTC", { eventId: "POLY-1488034", metadata: { title: "What price will Bitcoin hit in December?", closeTime: "2027-01-01T05:00:00Z" } }, BTC_DEC)!;

  it("fee estimate matches Jupiter docs example", () => {
    expect(Math.ceil(estimateFee(100, 0.25) * 100) / 100).toBeCloseTo(1.32, 2);
    expect(costForContracts(100, 0.25)).toBeCloseTo(26.31, 1);
  });

  it("estimates liquidation", () => {
    expect(estimateLiquidation("long", 130, 10)).toBeCloseTo(117.65, 1);
    expect(estimateLiquidation("short", 100, 5)).toBeCloseTo(119.5, 1);
  });

  it("long: picks lowest strike at or above liquidation", () => {
    const pos: PerpPosition = { id: "1", source: "manual", asset: "SOL", side: "long", entryPrice: 58, liquidationPrice: 47, marginUsd: 100, sizeUsd: 1000 };
    const c = chooseStrike(pos, solEvent, 58)!;
    expect(c.strike.price).toBe(50);
    expect(c.fit).toBe("covered");
  });

  it("long: falls back to a late strike when nothing sits above liquidation", () => {
    const pos: PerpPosition = { id: "1", source: "manual", asset: "SOL", side: "long", entryPrice: 58, liquidationPrice: 55, marginUsd: 100, sizeUsd: 1000 };
    const c = chooseStrike(pos, solEvent, 58)!;
    expect(c.strike.price).toBe(50);
    expect(c.fit).toBe("late");
  });

  it("short: picks highest up-strike at or below liquidation", () => {
    const pos: PerpPosition = { id: "2", source: "manual", asset: "BTC", side: "short", entryPrice: 46000, liquidationPrice: 53000, marginUsd: 200, sizeUsd: 2000 };
    const c = chooseStrike(pos, btcEvent, 46500)!;
    expect(c.strike.price).toBe(52500);
    expect(c.fit).toBe("covered");
  });

  it("quotes, bumps to $5 minimum, and builds scenarios", () => {
    const pos: PerpPosition = { id: "3", source: "manual", asset: "BTC", side: "long", entryPrice: 46500, liquidationPrice: 37000, marginUsd: 20, sizeUsd: 200 };
    const c = chooseStrike(pos, btcEvent, 46500)!;
    expect(c.strike.price).toBe(37500);
    const q = quoteShield(pos, c, 0.25)!; // $5 payout would cost < $5 -> bumped
    expect(q.bumpedToMinimum).toBe(true);
    expect(q.premiumUsd).toBe(5);
    const full = quoteShield(pos, c, 1, "breakeven")!;
    expect(full.payoutUsd - full.premiumUsd).toBeCloseTo(20, 0);
    const sc = buildScenarios(pos, full, 46500);
    const wick = sc.find((s) => s.key === "wick")!;
    expect(wick.net).toBeCloseTo(0, 0); // breakeven shield: liquidation nets ~zero
    expect(wick.netWithoutShield).toBe(-20);
    expect(sc.some((s) => s.key === "close")).toBe(true);
  });
});
