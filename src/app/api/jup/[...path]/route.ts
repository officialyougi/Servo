import { NextResponse } from "next/server";
import { cached, jupGet } from "@/lib/server/jup";

export const dynamic = "force-dynamic";

// Read-only proxy for Jupiter Prediction data. Trades go straight from the user's browser to
// Jupiter so that Jupiter's regional rules apply to the user, not to our server.
const ALLOWED = /^(events|markets|positions|orders|history)(\/|$)/;

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const joined = path.map(encodeURIComponent).join("/");
  if (!ALLOWED.test(joined)) return NextResponse.json({ error: "Not allowed" }, { status: 404 });
  const search = new URL(req.url).search;
  const target = `/${joined}${search}`;
  const userScoped = /^(positions|orders|history)/.test(joined);
  try {
    const data = await cached(`jup:${target}`, userScoped ? 4_000 : 20_000, () => jupGet(target));
    return NextResponse.json(data, {
      headers: { "cache-control": userScoped ? "no-store" : "public, s-maxage=15" },
    });
  } catch (err) {
    return NextResponse.json({ error: "Upstream error", detail: String(err) }, { status: 502 });
  }
}
