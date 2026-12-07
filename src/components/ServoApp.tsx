"use client";

import { useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { type AssetSymbol } from "@/lib/assets";
import { useLocalStorage, useMarkets, usePrice } from "@/lib/hooks";
import type { TouchEvent } from "@/lib/markets";
import { useJupiterPerps } from "@/lib/perps";
import { fmtNum, fmtUsd, type PerpPosition, type ShieldQuote } from "@/lib/shield";
import { DRAFT_KEY, SHIELDS_KEY, type ShieldRecord } from "@/lib/store";
import ConfirmDialog from "./ConfirmDialog";
import Header, { type Tab } from "./Header";
import PositionForm, { DEFAULT_DRAFT, draftToPosition, type Draft } from "./PositionForm";
import ShieldBuilder from "./ShieldBuilder";
import ShieldsList from "./ShieldsList";
import { Badge, Label, Spinner, cx } from "./ui";

export default function ServoApp() {
  const [tab, setTab] = useState<Tab>("protect");
  const [draft, setDraft] = useLocalStorage<Draft>(DRAFT_KEY, DEFAULT_DRAFT);
  const [records, setRecords] = useLocalStorage<ShieldRecord[]>(SHIELDS_KEY, []);
  const [selectedId, setSelectedId] = useState<string>("manual");
  const [dialog, setDialog] = useState<{ event: TouchEvent; quote: ShieldQuote; position: PerpPosition } | null>(null);
  const { connected, publicKey } = useWallet();

  const sol = usePrice("SOL");
  const btc = usePrice("BTC");
  const eth = usePrice("ETH");
  const prices: Partial<Record<AssetSymbol, number>> = useMemo(
    () => ({ SOL: sol.data?.price, BTC: btc.data?.price, ETH: eth.data?.price }),
    [sol.data?.price, btc.data?.price, eth.data?.price],
  );

  const perps = useJupiterPerps(publicKey?.toBase58() ?? null);
  const detected = perps.positions;

  const manual = draftToPosition(draft, prices[draft.asset] ?? null);
  const selected: PerpPosition | null =
    selectedId === "manual" ? manual : detected.find((p) => p.id === selectedId) ?? manual;
  const asset = selected?.asset ?? draft.asset;
  const mark = prices[asset] ?? null;
  const markets = useMarkets(asset);

  return (
    <>
      <Header tab={tab} onTab={setTab} />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
        {tab === "protect" ? (
          <>
            <div className="mb-6 sm:mb-8">
              <h1 className="font-display text-[30px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">Hit <span className="text-brand">save</span> on your trade.</h1>
              <p className="mt-1.5 max-w-2xl text-[15px] text-muted">
                Tell Servo where you get liquidated. We find the touch market that pays out if a wick gets there first.
              </p>
            </div>
            <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
              <section className="panel h-fit p-5">
                {connected && (
                  <div className="mb-5">
                    <Label hint={perps.loading ? <Spinner className="text-muted" /> : undefined}>Jupiter Perps positions</Label>
                    {detected.length === 0 && !perps.loading && (
                      <p className="rounded-xl border border-dashed border-line px-3 py-2.5 text-[12.5px] text-faint">
                        {perps.error ? "Couldn't read Jupiter Perps right now." : "No open Jupiter Perps positions found. Enter one below."}
                      </p>
                    )}
                    <div className="space-y-2">
                      {detected.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => setSelectedId(p.id)}
                          className={cx(
                            "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left",
                            selectedId === p.id ? "border-brand/50 bg-brand/[0.06]" : "border-line bg-bg/40 hover:border-line-2",
                          )}
                        >
                          <div>
                            <div className="flex items-center gap-2 text-sm font-semibold">
                              {p.asset}-PERP <Badge tone={p.side === "long" ? "good" : "red"}>{p.side}</Badge>
                            </div>
                            <div className="num text-[12px] text-muted">
                              liq ${fmtNum(p.liquidationPrice)} · {fmtUsd(p.sizeUsd)}
                            </div>
                          </div>
                          <div className="num text-right text-[12px] text-muted">margin {fmtUsd(p.marginUsd)}</div>
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setSelectedId("manual")}
                      className={cx(
                        "mt-3 w-full rounded-xl border px-3 py-2 text-left text-[13px] font-medium",
                        selectedId === "manual" ? "border-brand/50 bg-brand/[0.06] text-ink" : "border-line text-muted hover:text-ink",
                      )}
                    >
                      ✎ Enter a position from any exchange
                    </button>
                  </div>
                )}
                {selectedId === "manual" ? (
                  <PositionForm draft={draft} onChange={setDraft} prices={prices} />
                ) : (
                  selected && (
                    <div className="space-y-2 rounded-xl border border-line bg-bg/40 p-4 text-[13px]">
                      {[
                        ["Market", `${selected.asset}-PERP`],
                        ["Side", selected.side],
                        ["Entry", `$${fmtNum(selected.entryPrice)}`],
                        ["Liquidation", `$${fmtNum(selected.liquidationPrice)}`],
                        ["Margin", fmtUsd(selected.marginUsd)],
                        ["Size", fmtUsd(selected.sizeUsd)],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between">
                          <span className="text-muted">{k}</span>
                          <span className="num capitalize">{v}</span>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </section>

              <section className="panel p-5 sm:p-6">
                <ShieldBuilder
                  position={selected}
                  mark={mark}
                  markets={markets.data && markets.data.asset === asset ? markets.data : null}
                  marketsLoading={markets.loading}
                  marketsError={markets.error}
                  connected={connected}
                  onProtect={(event, quote) => selected && setDialog({ event, quote, position: selected })}
                />
              </section>
            </div>
          </>
        ) : (
          <>
            <div className="mb-6 sm:mb-8">
              <h1 className="font-display text-[30px] font-extrabold tracking-[-0.03em] sm:text-[44px]">My shields</h1>
              <p className="mt-1.5 text-[15px] text-muted">Live protection on your positions. Triggered shields can be claimed here.</p>
            </div>
            <ShieldsList records={records} prices={prices} onProtectClick={() => setTab("protect")} />
          </>
        )}
      </main>
      {dialog && (
        <ConfirmDialog
          open
          onClose={() => setDialog(null)}
          position={dialog.position}
          event={dialog.event}
          quote={dialog.quote}
          onSaved={(r) => setRecords((prev) => [r, ...prev.filter((x) => x.orderPubkey !== r.orderPubkey)])}
        />
      )}
    </>
  );
}
