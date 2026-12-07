"use client";

import { fmtNum, type Side } from "@/lib/shield";

interface Marker {
  key: string;
  price: number;
  label: string;
  color: string;
  row: 0 | 1;
}

export default function PriceRail({
  side,
  mark,
  entry,
  liquidation,
  trigger,
}: {
  side: Side;
  mark: number;
  entry: number;
  liquidation: number;
  trigger: number | null;
}) {
  const pts = [mark, entry, liquidation, ...(trigger ? [trigger] : [])];
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const pad = (hi - lo) * 0.18 || hi * 0.05;
  const min = lo - pad;
  const max = hi + pad;
  const pos = (p: number) => `${((p - min) / (max - min)) * 100}%`;

  const markers: Marker[] = [
    { key: "liq", price: liquidation, label: "Liquidation", color: "var(--color-loss)", row: 1 },
    { key: "now", price: mark, label: "Now", color: "var(--color-ink)", row: 0 },
  ];
  if (trigger) markers.push({ key: "trig", price: trigger, label: "Shield trigger", color: "var(--color-brand)", row: 0 });
  if (Math.abs(entry - mark) / mark > 0.004) markers.push({ key: "entry", price: entry, label: "Entry", color: "var(--color-muted)", row: 1 });

  const isLong = side === "long";
  const dangerStart = isLong ? 0 : ((liquidation - min) / (max - min)) * 100;
  const dangerEnd = isLong ? ((liquidation - min) / (max - min)) * 100 : 100;
  let shieldStart = 0;
  let shieldEnd = 0;
  if (trigger) {
    const a = ((trigger - min) / (max - min)) * 100;
    shieldStart = isLong ? 0 : a;
    shieldEnd = isLong ? a : 100;
  }

  return (
    <div className="relative h-[92px] select-none">
      {/* top labels */}
      {markers
        .filter((m) => m.row === 0)
        .map((m) => (
          <div key={m.key} className="absolute top-0 -translate-x-1/2 text-center" style={{ left: pos(m.price) }}>
            <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: m.color }}>
              {m.label}
            </div>
            <div className="num text-[12px] text-ink">${fmtNum(m.price)}</div>
          </div>
        ))}
      {/* rail */}
      <div className="absolute inset-x-0 top-[44px] h-[6px] rounded-full bg-line" />
      {trigger && (
        <div
          className="absolute top-[44px] h-[6px] rounded-full bg-brand/40"
          style={{ left: `${shieldStart}%`, width: `${shieldEnd - shieldStart}%` }}
        />
      )}
      <div
        className="hazard absolute top-[44px] h-[6px] rounded-full"
        style={{ left: `${dangerStart}%`, width: `${dangerEnd - dangerStart}%` }}
      />
      {markers.map((m) => (
        <div
          key={`${m.key}-tick`}
          className="absolute top-[38px] h-[18px] w-[2px] -translate-x-1/2 rounded"
          style={{ left: pos(m.price), background: m.color }}
        />
      ))}
      {/* bottom labels */}
      {markers
        .filter((m) => m.row === 1)
        .map((m) => (
          <div key={m.key} className="absolute top-[60px] -translate-x-1/2 text-center" style={{ left: pos(m.price) }}>
            <div className="num text-[12px] text-ink">${fmtNum(m.price)}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: m.color }}>
              {m.label}
            </div>
          </div>
        ))}
    </div>
  );
}
