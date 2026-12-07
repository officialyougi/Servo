/**
 * Fisheye keyboard — keys laid on concentric arcs, growing toward the viewer.
 * The centre key is Servo's red SAVE key, gently pressing on a loop.
 */
// Bowl-shaped fisheye: rows sit on circles centred above the stage, so the edges curve up
// and the nearest row (bottom) is the largest — like looking down at a keyboard through a wide lens.
const ROWS: { r: number; size: number; spread: number; labels: string[] }[] = [
  { r: 760, size: 50, spread: 0.118, labels: ["F1", "F2", "BUY", "SELL", "TP", "SL", "F7", "F8", "F9"] },
  { r: 850, size: 64, spread: 0.128, labels: ["TAB", "ALT", "LONG", "SHORT", "LEV", "CLOSE", "HODL", "ESC"] },
  { r: 960, size: 84, spread: 0.148, labels: ["SHIFT", "CAPS", "LIQUIDATE", "SAVE", "DELETE", "CTRL", "ENTER"] },
];

const CX = 600;
const CY = -560;

export default function Keyboard({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 470" className={className} role="img" aria-label="A keyboard with a red SAVE key">
      <defs>
        <linearGradient id="kb-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFDF9" />
          <stop offset="1" stopColor="#ECE4D9" />
        </linearGradient>
        <linearGradient id="kb-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F2474C" />
          <stop offset="0.6" stopColor="#E0262C" />
          <stop offset="1" stopColor="#C41E24" />
        </linearGradient>
        <linearGradient id="kb-deck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9CFC1" />
          <stop offset="1" stopColor="#C4B8A7" />
        </linearGradient>
        <linearGradient id="kb-fadeh" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.18" stopColor="#fff" />
          <stop offset="0.82" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="kb-fade" maskUnits="userSpaceOnUse" x="-60" y="0" width="1320" height="470">
          <rect x="-60" y="0" width="1320" height="470" fill="url(#kb-fadeh)" />
        </mask>
        <radialGradient id="kb-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#E0262C" stopOpacity="0.35" />
          <stop offset="1" stopColor="#E0262C" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* keyboard deck — a curved slab following the bowl */}
      <path d={`M -60 ${CY + 700} A 1260 1260 0 0 0 1260 ${CY + 700} L 1260 470 L -60 470 Z`} fill="url(#kb-deck)" opacity="0.55" mask="url(#kb-fade)" />
      <ellipse cx="600" cy="430" rx="190" ry="46" fill="url(#kb-glow)" />

      {ROWS.map((row, ri) =>
        row.labels.map((label, i) => {
          const n = row.labels.length;
          const angle = (i - (n - 1) / 2) * row.spread;
          const x = CX + row.r * Math.sin(angle);
          const y = CY + row.r * Math.cos(angle);
          const isSave = label === "SAVE";
          const isLiq = label === "LIQUIDATE";
          const w = row.size * (label.length > 6 ? 1.75 : label.length > 4 ? 1.35 : 1.1) * (isSave ? 1.25 : 1);
          const h = row.size * (isSave ? 1.12 : 1);
          const depth = row.size * 0.16;
          const deg = (-angle * 180) / Math.PI;
          if (!label && !isSave) {
            return (
              <g key={`${ri}-${i}`} transform={`translate(${x} ${y}) rotate(${deg})`}>
                <rect x={-w / 2} y={-h / 2 + depth} width={w} height={h} rx={h * 0.2} fill="#BDB09E" />
                <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h * 0.2} fill="url(#kb-paper)" stroke="#D3C7B6" />
              </g>
            );
          }
          return (
            <g key={`${ri}-${i}`} transform={`translate(${x} ${y}) rotate(${deg})`}>
              <g className={isSave ? "animate-key-press" : undefined} style={isSave ? { transformBox: "fill-box" } : undefined}>
                <rect x={-w / 2} y={-h / 2 + depth} width={w} height={h} rx={h * 0.2} fill={isSave ? "#8F1418" : "#BDB09E"} />
                <rect
                  x={-w / 2}
                  y={-h / 2}
                  width={w}
                  height={h}
                  rx={h * 0.2}
                  fill={isSave ? "url(#kb-red)" : "url(#kb-paper)"}
                  stroke={isSave ? "#B71C22" : "#D3C7B6"}
                />
                <rect
                  x={-w / 2 + h * 0.1}
                  y={-h / 2 + h * 0.07}
                  width={w - h * 0.2}
                  height={h * 0.72}
                  rx={h * 0.16}
                  fill="none"
                  stroke={isSave ? "#fff" : "#fff"}
                  strokeOpacity={isSave ? 0.25 : 0.9}
                />
                <text
                  x="0"
                  y={h * 0.06}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontFamily="var(--font-display)"
                  fontWeight={800}
                  fontSize={isSave ? h * 0.3 : h * 0.2}
                  letterSpacing={isSave ? 1.5 : 0.6}
                  fill={isSave ? "#fff" : isLiq ? "#978E84" : "#3a342e"}
                  textDecoration={isLiq ? "line-through" : undefined}
                >
                  {label}
                </text>
              </g>
            </g>
          );
        }),
      )}
    </svg>
  );
}
