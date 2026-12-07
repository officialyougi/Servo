"use client";

import { VersionedTransaction, type Connection } from "@solana/web3.js";
import { USDC_MINT } from "./assets";

const JUP_DIRECT = "https://api.jup.ag/prediction/v1";

export class TradeError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

async function parseError(res: Response): Promise<TradeError> {
  let body: { message?: string; code?: string; type?: string; error?: string } = {};
  try {
    body = await res.json();
  } catch {
    /* ignore */
  }
  const code = body.code ?? body.type;
  if (code === "unsupported_region") {
    return new TradeError("Protection isn't available in your region yet.", code);
  }
  if (res.status === 429) return new TradeError("Too many requests — give it a few seconds and retry.", "rate_limit");
  return new TradeError(body.message ?? body.error ?? `Request failed (${res.status})`, code);
}

export interface OrderBuild {
  transaction: string | null;
  txMeta: { blockhash: string; lastValidBlockHeight: number };
  execution?: { endpoint?: string; context?: unknown } | null;
  order: {
    orderPubkey: string;
    positionPubkey: string;
    marketId: string;
    newContractsDecimal?: string;
    newContracts?: number;
    contractsDecimal?: string;
    orderCostUsd?: string | number;
    newPayoutUsd?: string | number;
    payoutUsd?: string | number;
    estimatedTotalFeeUsd?: string | number;
    maxBuyPriceUsd?: string | number;
    newAvgPriceUsd?: string | number;
  };
}

const microToUsd = (v: string | number | undefined | null) => (v === undefined || v === null ? 0 : Number(v) / 1_000_000);

export function summarizeBuild(b: OrderBuild) {
  const o = b.order;
  const contracts = Number(o.newContractsDecimal ?? o.contractsDecimal ?? o.newContracts ?? 0);
  return {
    contracts,
    payoutUsd: microToUsd(o.newPayoutUsd ?? o.payoutUsd) || contracts,
    costUsd: microToUsd(o.orderCostUsd),
    feeUsd: microToUsd(o.estimatedTotalFeeUsd),
    avgPrice: microToUsd(o.newAvgPriceUsd ?? o.maxBuyPriceUsd),
  };
}

/** Build a YES buy on a touch market. Sent from the browser so regional rules apply to the user. */
export async function buildBuyOrder(params: {
  owner: string;
  marketId: string;
  depositUsd: number;
}): Promise<OrderBuild> {
  const res = await fetch(`${JUP_DIRECT}/orders`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      isBuy: true,
      isYes: true,
      ownerPubkey: params.owner,
      marketId: params.marketId,
      depositMint: USDC_MINT,
      depositAmount: String(Math.round(params.depositUsd * 1_000_000)),
    }),
  });
  if (!res.ok) throw await parseError(res);
  const build = (await res.json()) as OrderBuild;
  if (!build.transaction) throw new TradeError("Jupiter returned no transaction to sign.");
  return build;
}

export function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

type Signer = (tx: VersionedTransaction) => Promise<VersionedTransaction>;

/** Sign the order transaction in the wallet and submit it through Jupiter's executor. */
export async function signAndExecute(build: OrderBuild, signTransaction: Signer): Promise<string> {
  const tx = VersionedTransaction.deserialize(b64ToBytes(build.transaction!));
  const signed = await signTransaction(tx);
  const res = await fetch(`${JUP_DIRECT}/execute`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      signedTransaction: bytesToB64(signed.serialize()),
      context: build.execution?.context,
    }),
  });
  if (!res.ok) throw await parseError(res);
  const out = (await res.json()) as { status: string; signature: string | null; error: string | null };
  if (out.status !== "Success" || !out.signature) {
    throw new TradeError(out.error ?? "Transaction failed to execute.");
  }
  return out.signature;
}

export type OrderStatus = "created" | "pending" | "partiallyfilled" | "filled" | "failed" | "unknown";

export async function getOrderStatus(orderPubkey: string): Promise<OrderStatus> {
  try {
    const res = await fetch(`${JUP_DIRECT}/orders/status/${orderPubkey}`);
    if (!res.ok) return "unknown";
    const j = (await res.json()) as { status?: string; data?: { status?: string } };
    return ((j.status ?? j.data?.status ?? "unknown") as string).toLowerCase() as OrderStatus;
  } catch {
    return "unknown";
  }
}

export async function waitForFill(orderPubkey: string, timeoutMs = 45_000): Promise<OrderStatus> {
  const start = Date.now();
  let last: OrderStatus = "unknown";
  while (Date.now() - start < timeoutMs) {
    last = await getOrderStatus(orderPubkey);
    if (last === "filled" || last === "failed") return last;
    await new Promise((r) => setTimeout(r, 2500));
  }
  return last;
}

/** Claim a settled winning shield. Built server-side (needs the API key), signed here, sent via RPC. */
export async function claimShield(params: {
  positionPubkey: string;
  owner: string;
  signTransaction: Signer;
  connection: Connection;
}): Promise<string> {
  const res = await fetch(`/api/claim`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ positionPubkey: params.positionPubkey, ownerPubkey: params.owner }),
  });
  if (!res.ok) throw await parseError(res);
  const { transaction } = (await res.json()) as { transaction: string };
  const tx = VersionedTransaction.deserialize(b64ToBytes(transaction));
  const signed = await params.signTransaction(tx);
  const sig = await params.connection.sendRawTransaction(signed.serialize(), { skipPreflight: false });
  return sig;
}

export interface JupPosition {
  pubkey: string;
  marketId: string;
  eventId?: string;
  isYes: boolean;
  contractsDecimal?: string;
  contracts?: number;
  totalCostUsd?: string | number;
  valueUsd?: string | number | null;
  markPriceUsd?: string | number | null;
  sellPriceUsd?: string | number | null;
  payoutUsd?: string | number | null;
  claimable?: boolean;
  claimed?: boolean;
  openedAt?: number | string;
  eventMetadata?: { title?: string; closeTime?: string };
  marketMetadata?: { title?: string; status?: string; result?: string | null; closeTime?: number };
}

export async function listPositions(owner: string): Promise<JupPosition[]> {
  const res = await fetch(`/api/jup/positions?ownerPubkey=${owner}&start=0&end=50`);
  if (!res.ok) throw await parseError(res);
  const j = (await res.json()) as { data?: JupPosition[] };
  return j.data ?? [];
}

export const usd = microToUsd;
