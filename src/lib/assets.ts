export type AssetSymbol = "BTC" | "ETH" | "SOL";

export interface AssetConfig {
  symbol: AssetSymbol;
  /** Name used in Polymarket "What price will <name> hit ..." event titles */
  marketName: string;
  /** Binance spot pair — the resolution source for these touch markets */
  binance: string;
  /** Display decimals for prices */
  decimals: number;
  /** Mint of the asset custody on Jupiter Perps (used by the on-chain reader) */
  perpsMint: string;
}

export const ASSETS: Record<AssetSymbol, AssetConfig> = {
  BTC: {
    symbol: "BTC",
    marketName: "Bitcoin",
    binance: "BTCUSDT",
    decimals: 0,
    perpsMint: "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh",
  },
  ETH: {
    symbol: "ETH",
    marketName: "Ethereum",
    binance: "ETHUSDT",
    decimals: 2,
    perpsMint: "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
  },
  SOL: {
    symbol: "SOL",
    marketName: "Solana",
    binance: "SOLUSDT",
    decimals: 2,
    perpsMint: "So11111111111111111111111111111111111111112",
  },
};

export const ASSET_LIST: AssetSymbol[] = ["SOL", "BTC", "ETH"];

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export function isAssetSymbol(v: string): v is AssetSymbol {
  return v === "BTC" || v === "ETH" || v === "SOL";
}
