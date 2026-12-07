/**
 * Servo mark — "the Save Key".
 * A red keycap; on its face, a candle whose falling wick lands on a floor.
 * Servo (Latin): I save, I preserve.
 */
export function LogoMark({ size = 32, mono = false }: { size?: number; mono?: boolean }) {
  const top = mono ? "#141210" : "url(#sv-top)";
  const side = mono ? "#000" : "#8F1418";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <defs>
        <linearGradient id="sv-top" x1="8" y1="2" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F2474C" />
          <stop offset="0.55" stopColor="#E0262C" />
          <stop offset="1" stopColor="#C41E24" />
        </linearGradient>
      </defs>
      {/* key side (depth) */}
      <rect x="3" y="6" width="34" height="32" rx="9" fill={side} />
      {/* key top */}
      <rect x="3" y="2" width="34" height="32" rx="9" fill={top} />
      <rect x="3.75" y="2.75" width="32.5" height="30.5" rx="8.25" stroke="#fff" strokeOpacity="0.28" strokeWidth="1.5" />
      {/* candle: upper wick, body, lower wick */}
      <path d="M20 7.5v4.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="15.5" y="11.5" width="9" height="10.5" rx="2.2" fill="#fff" />
      <path d="M20 22v3.6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      {/* the floor that catches it */}
      <path d="M11 27.6h18" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ size = 32, tagline = false }: { size?: number; tagline?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[23px] font-extrabold tracking-[-0.03em] text-ink">servo</span>
        {tagline && (
          <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.22em] text-muted">Save your position</span>
        )}
      </span>
    </span>
  );
}

/** A word "selected" in Servo red, with design-tool handles. */
export function Selected({ children }: { children: React.ReactNode }) {
  return (
    <span className="select-box">
      {children}
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
