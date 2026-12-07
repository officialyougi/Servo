import { NextResponse } from "next/server";
import { ASSETS, isAssetSymbol } from "@/lib/assets";
import { cached } from "@/lib/server/jup";

export const dynamic = "force-dynamic";

// Binance is the resolution source for the touch markets, so we show its price.
// data-api.binance.vision is Binance's public market-data mirror (not geo-restricted).
const SOURCES = ["https://data-api.binance.vision", "https://api.binance.com"];

interface Ticker {
  lastPrice: string;
  lowPrice: string;
  highPrice: string;
  priceChangePercent: string;
}

async function load(symbol: string) {
  let lastErr: unknown;
  for (const base of SOURCES) {
    try {
      const res = await fetch(`${base}/api/v3/ticker/24hr?symbol=${symbol}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`${res.status}`);
      const t = (await res.json()) as Ticker;
      return {
        price: Number(t.lastPrice),
        low24h: Number(t.lowPrice),
        high24h: Number(t.highPrice),
        change24h: Number(t.priceChangePercent) / 100,
        source: "Binance",
        at: Date.now(),
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

export async function GET(req: Request) {
  const asset = new URL(req.url).searchParams.get("asset")?.toUpperCase() ?? "";
  if (!isAssetSymbol(asset)) return NextResponse.json({ error: "Unknown asset" }, { status: 400 });
  try {
    const data = await cached(`price:${asset}`, 5_000, () => load(ASSETS[asset].binance));
    return NextResponse.json({ asset, ...data }, { headers: { "cache-control": "public, s-maxage=5" } });
  } catch (err) {
    return NextResponse.json({ error: "Price unavailable", detail: String(err) }, { status: 502 });
  }
}
