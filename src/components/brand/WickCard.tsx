/**
 * Hero chart: price drifts, one wick plunges through the liquidation line,
 * Servo's floor catches it and the shield pays out.
 */
const candles: [number, number, number, number][] = [
  // open, close, high, low (in chart units; higher = higher price)
  [62, 66, 70, 58],
  [66, 64, 69, 60],
  [64, 69, 72, 62],
  [69, 67, 71, 63],
  [67, 71, 75, 65],
  [71, 70, 74, 66],
  [70, 73, 77, 68],
  [73, 72, 76, 22], // the wick
  [72, 76, 79, 70],
  [76, 79, 83, 74],
  [79, 82, 85, 77],
];

export default function WickCard({ className }: { className?: string }) {
  const W = 440;
  const H = 230;
  const pad = 22;
  const y = (v: number) => H - pad - ((v - 15) / (90 - 15)) * (H - pad * 2);
  const step = (W - pad * 2) / candles.length;
  const liqY = y(34);
  const floorY = y(38);
  const wickX = pad + step * 7 + step / 2;

  return (
    <div className={`panel overflow-hidden p-0 ${className ?? ""}`}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-display text-[15px] font-extrabold">SOL-PERP</span>
          <span className="rounded-md bg-gain/10 px-1.5 py-0.5 text-[10.5px] font-bold text-gain">LONG 10×</span>
        </div>
        <span className="num text-[12px] text-muted">1m</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full">
        {/* grid */}
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="#E5DCCF" strokeDasharray="2 5" />
        ))}
        {/* liquidation hazard line */}
        <rect x="0" y={liqY - 3} width={W} height="6" fill="url(#hz)" opacity="0.9" />
        <defs>
          <pattern id="hz" width="12" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#141210" />
            <rect x="6" width="6" height="6" fill="#F2B705" />
          </pattern>
        </defs>
        {/* servo floor */}
        <line x1="0" x2={W} y1={floorY} y2={floorY} stroke="#E0262C" strokeWidth="2.5" />
        {candles.map(([o, c, h, l], i) => {
          const x = pad + step * i + step / 2;
          const up = c >= o;
          const color = up ? "#0D8A57" : "#B4232A";
          const top = y(Math.max(o, c));
          const bot = y(Math.min(o, c));
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={y(h)} y2={y(l)} stroke={i === 7 ? "#B4232A" : color} strokeWidth={i === 7 ? 2.4 : 1.6} />
              <rect x={x - step * 0.28} y={top} width={step * 0.56} height={Math.max(2, bot - top)} rx="1.5" fill={color} />
            </g>
          );
        })}
        {/* catch marker */}
        <circle cx={wickX} cy={floorY} r="7" fill="#fff" stroke="#E0262C" strokeWidth="2.5" />
        <circle cx={wickX} cy={floorY} r="2.8" fill="#E0262C" />
      </svg>
      <div className="grid grid-cols-2 border-t border-line text-[12px]">
        <div className="flex items-center gap-2 border-r border-line px-4 py-3">
          <span className="hazard h-2.5 w-5 rounded-sm" />
          <span className="text-muted">
            Liquidated at <span className="num text-ink">$117</span>
          </span>
        </div>
        <div className="flex items-center gap-2 px-4 py-3">
          <span className="h-2.5 w-5 rounded-sm bg-brand" />
          <span className="text-muted">
            Servo floor <span className="num text-ink">$120</span>
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between bg-ember px-4 py-3 text-white">
        <span className="text-[12.5px] font-medium text-white/80">Shield fired on the wick</span>
        <span className="num text-[15px] font-bold text-[#7CF0B9]">+$100.00 paid</span>
      </div>
    </div>
  );
}
