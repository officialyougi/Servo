import type { AssetSymbol } from "./assets";
import type { Direction, Timeframe } from "./markets";
import type { Side } from "./shield";

/** What we remember locally about a shield, so My Shields can explain what it protects. */
export interface ShieldRecord {
  orderPubkey: string;
  positionPubkey: string;
  marketId: string;
  eventTitle: string;
  timeframe: Timeframe;
  asset: AssetSymbol;
  direction: Direction;
  trigger: number;
  closeTime: number;
  payoutUsd: number;
  costUsd: number;
  signature: string;
  createdAt: number;
  protects: { side: Side; entry: number; liquidation: number; marginUsd: number; source: "manual" | "jupiter" };
}

export const SHIELDS_KEY = "servo:shields:v1";
export const DRAFT_KEY = "servo:draft:v1";
