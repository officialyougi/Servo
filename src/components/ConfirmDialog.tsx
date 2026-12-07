"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { ASSETS } from "@/lib/assets";
import { TIMEFRAME_LABEL, type TouchEvent } from "@/lib/markets";
import { fmtNum, fmtUsd, type PerpPosition, type ShieldQuote } from "@/lib/shield";
import type { ShieldRecord } from "@/lib/store";
import { buildBuyOrder, signAndExecute, summarizeBuild, waitForFill, type OrderBuild } from "@/lib/trade";
import { Notice, Spinner } from "./ui";

type Phase = "quoting" | "review" | "signing" | "done" | "error";

export default function ConfirmDialog({
  open,
  onClose,
  position,
  event,
  quote,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  position: PerpPosition;
  event: TouchEvent;
  quote: ShieldQuote;
  onSaved: (r: ShieldRecord) => void;
}) {
  const { publicKey, signTransaction } = useWallet();
  const [phase, setPhase] = useState<Phase>("quoting");
  const [build, setBuild] = useState<OrderBuild | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [fill, setFill] = useState<string>("");

  const strike = quote.choice.strike;
  const deposit = Math.ceil(quote.premiumUsd * 100) / 100;

  const fetchQuote = async () => {
    if (!publicKey) return;
    setPhase("quoting");
    setError(null);
    try {
      const b = await buildBuyOrder({ owner: publicKey.toBase58(), marketId: strike.marketId, depositUsd: deposit });
      setBuild(b);
      setPhase("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
    }
  };

  useEffect(() => {
    if (open) fetchQuote();
    else {
      setBuild(null);
      setSignature(null);
      setFill("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  const s = build ? summarizeBuild(build) : null;
  const dirWord = strike.direction === "down" ? "drops to" : "rises to";
  const closeDate = new Date(event.closeTime * 1000).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  const confirm = async () => {
    if (!build || !signTransaction || !publicKey) return;
    setPhase("signing");
    setError(null);
    try {
      const sig = await signAndExecute(build, signTransaction);
      setSignature(sig);
      setFill("confirming");
      const rec: ShieldRecord = {
        orderPubkey: build.order.orderPubkey,
        positionPubkey: build.order.positionPubkey,
        marketId: strike.marketId,
        eventTitle: event.title,
        timeframe: event.timeframe,
        asset: position.asset,
        direction: strike.direction,
        trigger: strike.price,
        closeTime: event.closeTime,
        payoutUsd: s?.payoutUsd ?? quote.payoutUsd,
        costUsd: s?.costUsd || deposit,
        signature: sig,
        createdAt: Date.now(),
        protects: {
          side: position.side,
          entry: position.entryPrice,
          liquidation: position.liquidationPrice,
          marginUsd: position.marginUsd,
          source: position.source,
        },
      };
      onSaved(rec);
      setPhase("done");
      const st = await waitForFill(build.order.orderPubkey);
      setFill(st);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/rejected|cancel/i.test(msg) ? "You cancelled the signature in your wallet." : msg);
      setPhase("error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        className="panel w-full max-w-md rounded-b-none p-5 sm:rounded-[20px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">
            {phase === "done" ? "Position saved" : "Confirm your shield"}
          </h3>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="rounded-2xl border border-line bg-bg/50 p-4">
          <div className="text-[13px] text-muted">
            Pays out if {ASSETS[position.asset].marketName} {dirWord}
          </div>
          <div className="num mt-0.5 text-2xl font-semibold text-brand">${fmtNum(strike.price)}</div>
          <div className="mt-1 text-[12.5px] text-muted">
            {TIMEFRAME_LABEL[event.timeframe]} · until {closeDate}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-faint">You pay</div>
              <div className="num text-lg font-semibold">{fmtUsd(s?.costUsd || deposit)}</div>
              {s && s.feeUsd > 0 && <div className="num text-[12px] text-faint">incl. {fmtUsd(s.feeUsd)} fee</div>}
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-faint">Payout if triggered</div>
              <div className="num text-lg font-semibold text-gain">{fmtUsd(s?.payoutUsd ?? quote.payoutUsd)}</div>
              <div className="num text-[12px] text-faint">{fmtNum(s?.contracts ?? quote.contracts)} contracts</div>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {phase === "quoting" && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Spinner /> Getting a live quote from Jupiter…
            </div>
          )}
          {phase === "review" && (
            <Notice>
              Settles on Binance {ASSETS[position.asset].binance} 1-minute lows/highs. Your perp position isn&apos;t touched —
              this is a separate protection contract in your wallet.
            </Notice>
          )}
          {phase === "error" && error && <Notice tone="red" title="Couldn't complete">{error}</Notice>}
          {phase === "done" && (
            <Notice tone="good" title="Shield bought">
              {fill === "filled" ? "Filled on Jupiter. " : fill === "confirming" ? "Confirming fill… " : ""}
              It now lives in My shields.{" "}
              {signature && (
                <a className="text-brand underline" href={`https://solscan.io/tx/${signature}`} target="_blank" rel="noreferrer">
                  View on Solscan
                </a>
              )}
            </Notice>
          )}
        </div>

        <div className="mt-5 flex gap-2.5">
          {phase === "done" ? (
            <button onClick={onClose} className="key h-12 flex-1">
              Done
            </button>
          ) : (
            <>
              <button onClick={onClose} className="key-paper h-12 px-5">
                Cancel
              </button>
              {phase === "error" ? (
                <button onClick={fetchQuote} className="key-paper h-12 flex-1">
                  Try again
                </button>
              ) : (
                <button
                  onClick={confirm}
                  disabled={phase !== "review"}
                  className="key h-12 flex-1"
                >
                  {phase === "signing" ? (
                    <>
                      <Spinner /> Check your wallet…
                    </>
                  ) : (
                    "Sign & save"
                  )}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
