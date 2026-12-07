"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { ASSETS, type AssetSymbol } from "@/lib/assets";
import { parseStrikeTitle } from "@/lib/markets";
import { fmtNum, fmtUsd, timeLeft } from "@/lib/shield";
import type { ShieldRecord } from "@/lib/store";
import { claimShield, listPositions, usd, type JupPosition } from "@/lib/trade";
import { Badge, Notice, Spinner, cx } from "./ui";

type Status = "active" | "triggered" | "paid" | "expired" | "pending";

interface Row {
  key: string;
  asset: AssetSymbol | null;
  title: string;
  trigger: number | null;
  direction: "down" | "up" | null;
  payoutUsd: number;
  costUsd: number;
  valueUsd: number | null;
  closeTime: number | null;
  status: Status;
  claimable: boolean;
  positionPubkey: string | null;
  record?: ShieldRecord;
}

function assetFromTitle(title?: string): AssetSymbol | null {
  if (!title) return null;
  for (const a of Object.values(ASSETS)) if (title.includes(`will ${a.marketName} hit`)) return a.symbol;
  return null;
}

function toRows(positions: JupPosition[], records: ShieldRecord[]): Row[] {
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const p of positions) {
    const evTitle = p.eventMetadata?.title ?? "";
    const asset = assetFromTitle(evTitle);
    if (!asset || !p.isYes) continue;
    const rec = records.find((r) => r.positionPubkey === p.pubkey) ?? records.find((r) => r.marketId === p.marketId);
    const strike = parseStrikeTitle(p.marketMetadata?.title ?? "");
    const result = p.marketMetadata?.result ?? null;
    const status: Status = result === "yes" ? (p.claimed ? "paid" : "triggered") : result === "no" ? "expired" : "active";
    const contracts = Number(p.contractsDecimal ?? p.contracts ?? 0);
    seen.add(p.pubkey);
    rows.push({
      key: p.pubkey,
      asset,
      title: evTitle,
      trigger: strike?.price ?? rec?.trigger ?? null,
      direction: strike?.direction ?? rec?.direction ?? null,
      payoutUsd: usd(p.payoutUsd) || contracts,
      costUsd: usd(p.totalCostUsd),
      valueUsd: p.valueUsd === null || p.valueUsd === undefined ? null : usd(p.valueUsd),
      closeTime: p.marketMetadata?.closeTime ?? rec?.closeTime ?? null,
      status,
      claimable: Boolean(p.claimable),
      positionPubkey: p.pubkey,
      record: rec,
    });
  }
  // Freshly bought shields that the API hasn't indexed yet
  for (const r of records) {
    if (seen.has(r.positionPubkey) || rows.some((x) => x.record === r)) continue;
    if (Date.now() - r.createdAt > 10 * 60_000) continue;
    rows.push({
      key: r.orderPubkey,
      asset: r.asset,
      title: r.eventTitle,
      trigger: r.trigger,
      direction: r.direction,
      payoutUsd: r.payoutUsd,
      costUsd: r.costUsd,
      valueUsd: null,
      closeTime: r.closeTime,
      status: "pending",
      claimable: false,
      positionPubkey: null,
      record: r,
    });
  }
  const order: Record<Status, number> = { triggered: 0, pending: 1, active: 2, paid: 3, expired: 4 };
  return rows.sort((a, b) => order[a.status] - order[b.status]);
}

export default function ShieldsList({
  records,
  prices,
  onProtectClick,
}: {
  records: ShieldRecord[];
  prices: Partial<Record<AssetSymbol, number>>;
  onProtectClick: () => void;
}) {
  const { publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const [positions, setPositions] = useState<JupPosition[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimMsg, setClaimMsg] = useState<{ tone: "good" | "red"; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!publicKey) return;
    try {
      setPositions(await listPositions(publicKey.toBase58()));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [publicKey]);

  useEffect(() => {
    setPositions(null);
    load();
    const id = setInterval(load, 15_000);
    return () => clearInterval(id);
  }, [load]);

  if (!publicKey) {
    return (
      <div className="panel flex flex-col items-center gap-2 p-10 text-center">
        <div className="text-lg font-semibold">Connect your wallet</div>
        <p className="max-w-sm text-sm text-muted">Your shields live in your wallet. Connect it to see what&apos;s protected.</p>
      </div>
    );
  }

  const rows = positions ? toRows(positions, records) : [];

  const claim = async (row: Row) => {
    if (!row.positionPubkey || !signTransaction) return;
    setClaiming(row.key);
    setClaimMsg(null);
    try {
      const sig = await claimShield({ positionPubkey: row.positionPubkey, owner: publicKey.toBase58(), signTransaction, connection });
      setClaimMsg({ tone: "good", text: `Claimed ${fmtUsd(row.payoutUsd)}. Tx ${sig.slice(0, 8)}…` });
      load();
    } catch (e) {
      setClaimMsg({ tone: "red", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setClaiming(null);
    }
  };

  return (
    <div className="space-y-4">
      {claimMsg && <Notice tone={claimMsg.tone}>{claimMsg.text}</Notice>}
      {error && <Notice tone="red" title="Couldn't load shields">{error}</Notice>}
      {!positions && !error && (
        <div className="panel flex items-center justify-center gap-2 p-10 text-muted">
          <Spinner /> Loading your shields…
        </div>
      )}
      {positions && rows.length === 0 && (
        <div className="panel flex flex-col items-center gap-3 p-10 text-center">
          <div className="text-lg font-semibold">No shields yet</div>
          <p className="max-w-sm text-sm text-muted">Protect a perp position and it will show up here with a live distance-to-trigger meter.</p>
          <button onClick={onProtectClick} className="key mt-2 h-12 px-6">
            Protect a position
          </button>
        </div>
      )}
      {rows.map((r) => {
        const live = r.asset ? prices[r.asset] : undefined;
        const dist = live && r.trigger ? Math.abs(live - r.trigger) / live : null;
        return (
          <div key={r.key} className="panel p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold">{r.asset ?? "—"}</span>
                  {r.status === "active" && <Badge tone="good">Active</Badge>}
                  {r.status === "pending" && <Badge>Confirming</Badge>}
                  {r.status === "triggered" && <Badge tone="good">Triggered · paid out</Badge>}
                  {r.status === "paid" && <Badge>Claimed</Badge>}
                  {r.status === "expired" && <Badge>Expired unused</Badge>}
                </div>
                <div className="mt-1 text-[13px] text-muted">
                  Pays if {r.asset ? ASSETS[r.asset].marketName : "price"} {r.direction === "up" ? "rises to" : "drops to"}{" "}
                  <span className="num text-ink">${r.trigger ? fmtNum(r.trigger) : "—"}</span>
                  {r.closeTime ? ` · ${r.status === "active" || r.status === "pending" ? `${timeLeft(r.closeTime)} left` : new Date(r.closeTime * 1000).toLocaleDateString()}` : ""}
                </div>
                {r.record && (
                  <div className="mt-1 text-[12px] text-faint">
                    Protects {r.record.protects.side} · liq ${fmtNum(r.record.protects.liquidation)} · margin {fmtUsd(r.record.protects.marginUsd)}
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-faint">Payout</div>
                <div className="num text-xl font-semibold text-gain">{fmtUsd(r.payoutUsd)}</div>
                <div className="num text-[12px] text-faint">cost {fmtUsd(r.costUsd)}</div>
              </div>
            </div>
            {(r.status === "active" || r.status === "pending") && dist !== null && (
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[12px] text-muted">
                  <span>Distance to trigger</span>
                  <span className="num text-ink">{(dist * 100).toFixed(1)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-line">
                  <div
                    className={cx("h-full rounded-full", dist < 0.03 ? "bg-amber" : "bg-gain")}
                    style={{ width: `${Math.max(4, 100 - Math.min(100, dist * 400))}%` }}
                  />
                </div>
              </div>
            )}
            {r.status === "triggered" && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-gain/25 bg-gain/[0.06] px-3.5 py-3">
                <span className="text-[13px] text-muted">
                  Your shield fired. {r.claimable ? "Claim your payout now." : "Payout is settling — it becomes claimable shortly (auto-claimed within 24h)."}
                </span>
                {r.claimable && (
                  <button
                    onClick={() => claim(r)}
                    disabled={claiming === r.key}
                    className="key h-11 shrink-0 px-4 text-sm"
                  >
                    {claiming === r.key && <Spinner />} Claim {fmtUsd(r.payoutUsd)}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
