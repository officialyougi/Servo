import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { BN } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { candidatePdas, liquidationPrice } from "../src/lib/server/jupiterPerps";

describe("jupiter perps reader", () => {
  it("derives 9 distinct position slots per wallet", () => {
    const slots = candidatePdas(new PublicKey("BQ72nSv9f3PRyRKCBnHLVrerrv37CYTHm5h3s9VSGQDV"));
    expect(slots).toHaveLength(9);
    expect(new Set(slots.map((s) => s.address.toBase58())).size).toBe(9);
  });

  it("computes a long liquidation price below entry", () => {
    // Long SOL: entry $130, size $1,000, collateral $100 (10x), 0.06% close fee, 250x max leverage.
    const pos = {
      owner: PublicKey.default,
      custody: PublicKey.default,
      collateralCustody: PublicKey.default,
      side: { long: {} },
      price: new BN(130_000_000),
      sizeUsd: new BN(1_000_000_000),
      collateralUsd: new BN(100_000_000),
      cumulativeInterestSnapshot: new BN(0),
    };
    const custody = {
      pricing: { tradeImpactFeeScalar: new BN(0), maxLeverage: new BN(2_500_000) },
      decreasePositionBps: new BN(6),
      fundingRateState: { cumulativeInterestRate: new BN(0) },
    };
    const liq = Number(liquidationPrice(pos, custody, custody).toString()) / 1e6;
    // maxLoss = 1000/250 + 0.6 = 4.6 ; diff = (100-4.6)*130/1000 = 12.402 → 117.598
    expect(liq).toBeCloseTo(117.598, 2);
    const short = { ...pos, side: { short: {} } };
    const liqS = Number(liquidationPrice(short, custody, custody).toString()) / 1e6;
    expect(liqS).toBeCloseTo(142.402, 2);
  });
});
