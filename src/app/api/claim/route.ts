import { NextResponse } from "next/server";
import { JUP_BASE } from "@/lib/server/jup";

export const dynamic = "force-dynamic";

const PUBKEY = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

// Claims require a Jupiter API key, so they are built server-side. Signing stays in the user's wallet.
export async function POST(req: Request) {
  let body: { positionPubkey?: string; ownerPubkey?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* ignore */
  }
  const { positionPubkey, ownerPubkey } = body;
  if (!positionPubkey || !ownerPubkey || !PUBKEY.test(positionPubkey) || !PUBKEY.test(ownerPubkey)) {
    return NextResponse.json({ message: "Invalid position or owner." }, { status: 400 });
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (process.env.JUP_API_KEY) headers["x-api-key"] = process.env.JUP_API_KEY;
  const res = await fetch(`${JUP_BASE}/positions/${positionPubkey}/claim`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ownerPubkey }),
    cache: "no-store",
  });
  const text = await res.text();
  return new NextResponse(text, { status: res.status, headers: { "content-type": "application/json" } });
}
