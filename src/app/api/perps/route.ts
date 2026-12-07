import { NextResponse } from "next/server";
import { readJupiterPerps } from "@/lib/server/jupiterPerps";

export const dynamic = "force-dynamic";

const PUBKEY = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(req: Request) {
  const owner = new URL(req.url).searchParams.get("owner") ?? "";
  if (!PUBKEY.test(owner)) return NextResponse.json({ error: "Invalid wallet" }, { status: 400 });
  try {
    const positions = await readJupiterPerps(owner);
    return NextResponse.json({ positions }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return NextResponse.json({ error: "Could not read Jupiter Perps", detail: String(err) }, { status: 502 });
  }
}
