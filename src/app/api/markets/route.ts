import { NextResponse } from "next/server";
import { ASSETS, isAssetSymbol, type AssetSymbol } from "@/lib/assets";
import {
  buildTouchEvent,
  isTouchEventFor,
  pickCurrentEvents,
  type RawEvent,
  type RawMarket,
  type TouchEvent,
} from "@/lib/markets";
import { cached, jupGet } from "@/lib/server/jup";

export const dynamic = "force-dynamic";

interface SearchResponse {
  data?: (RawEvent & { isActive?: boolean })[];
}
interface MarketsResponse {
  data?: RawMarket[];
}

async function loadAsset(asset: AssetSymbol) {
  const { marketName } = ASSETS[asset];
  const now = Math.floor(Date.now() / 1000);
  const search = await jupGet<SearchResponse>(
    `/events/search?query=${encodeURIComponent(`${marketName} hit`)}`,
  );
  const candidates = (search.data ?? [])
    .filter((e) => isTouchEventFor(e.metadata?.title ?? "", marketName))
    .filter((e) => new Date(e.metadata.closeTime).getTime() / 1000 > now + 30 * 60)
    .slice(0, 8);

  const events: TouchEvent[] = [];
  for (const ev of candidates) {
    const m = await jupGet<MarketsResponse>(`/events/${encodeURIComponent(ev.eventId)}/markets`);
    const built = buildTouchEvent(asset, ev, m.data ?? []);
    if (built) events.push(built);
  }
  const current = pickCurrentEvents(events, now);
  return { asset, fetchedAt: Date.now(), events: current };
}

export async function GET(req: Request) {
  const asset = new URL(req.url).searchParams.get("asset")?.toUpperCase() ?? "";
  if (!isAssetSymbol(asset)) {
    return NextResponse.json({ error: "Unknown asset" }, { status: 400 });
  }
  try {
    const data = await cached(`markets:${asset}`, 45_000, () => loadAsset(asset));
    return NextResponse.json(data, {
      headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=90" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Could not load protection markets right now.", detail: String(err) },
      { status: 502 },
    );
  }
}
