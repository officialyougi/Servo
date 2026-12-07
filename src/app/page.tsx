import Link from "next/link";
import { LogoMark, Selected, Wordmark } from "@/components/Logo";
import Keyboard from "@/components/brand/Keyboard";
import WickCard from "@/components/brand/WickCard";

const steps = [
  {
    key: "1",
    title: "Show us the trade",
    body: "Servo reads your Jupiter Perps position, or you paste one from any exchange: coin, direction, margin, liquidation price.",
  },
  {
    key: "2",
    title: "We set your floor",
    body: "Servo scans live Solana touch markets and picks the level that fires at or before your liquidation, sized to your margin.",
  },
  {
    key: "3",
    title: "The wick pays you",
    body: "If price touches your floor, the shield pays $1 per contract instantly. Lose the trade, keep your money, re-enter.",
  },
];

const faqs = [
  {
    q: "What am I actually buying?",
    a: "A YES position on a prediction market like “Will SOL drop to $50 this week?”. Each contract pays $1 if price touches the level before expiry, and $0 if it doesn’t. Servo picks the market and size for you.",
  },
  {
    q: "What price decides if it pays?",
    a: "These touch markets settle on Binance 1-minute candles. If any 1-minute low (or high, for shorts) reaches the level, the market resolves YES immediately — wicks count.",
  },
  {
    q: "Does Servo touch my perp position?",
    a: "No. Your perp stays exactly where it is. The shield is a separate position in your own wallet. Servo never holds your funds.",
  },
  {
    q: "Which perps can I protect?",
    a: "Any BTC, ETH or SOL perp. Jupiter Perps positions are detected automatically; positions from Drift, Hyperliquid, Binance, Bybit or anywhere else can be entered by hand.",
  },
  {
    q: "Where is it available?",
    a: "Trades route through Jupiter’s prediction markets on Solana, which aren’t available to users in the US, South Korea or Australia.",
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* ——— Nav ——— */}
      <header className="mx-auto flex h-20 max-w-6xl items-center px-4 sm:px-6">
        <Wordmark tagline />
        <nav className="ml-auto flex items-center gap-3">
          <a href="#how" className="hidden px-2 text-sm font-medium text-muted hover:text-ink sm:block">
            How it works
          </a>
          <a href="#meaning" className="hidden px-2 text-sm font-medium text-muted hover:text-ink md:block">
            Why “Servo”
          </a>
          <Link href="/app" className="key h-11 px-5 text-[14px]">
            Launch app
          </Link>
        </nav>
      </header>

      {/* ——— Hero ——— */}
      <section className="relative">
        <div className="mx-auto max-w-5xl px-4 pt-10 text-center sm:px-6 sm:pt-14">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-1.5 text-[12px] font-medium text-muted shadow-sm">
            <span className="relative inline-flex h-2 w-2 text-brand pulse-dot">
              <span className="h-2 w-2 rounded-full bg-brand" />
            </span>
            Live on Solana · liquidation protection for perps
          </div>
          <h1 className="font-display mx-auto mt-8 max-w-4xl text-[46px] font-extrabold leading-[1.02] tracking-[-0.045em] sm:text-[84px]">
            Press <Selected>SAVE</Selected>
            <br className="hidden sm:block" /> on every trade.
          </h1>
          <p className="mx-auto mt-7 max-w-2xl text-[17px] leading-relaxed text-muted sm:text-[19px]">
            One wick shouldn&apos;t wipe out your margin. Servo protects your perp with a Solana prediction market that pays
            you back if price touches your liquidation — even if it recovers a minute later.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <Link href="/app" className="key h-14 px-7 text-[16px]">
              Save a position
            </Link>
            <a href="#how" className="key-paper h-14 px-7 text-[16px]">
              How it works
            </a>
          </div>
        </div>

        {/* Hero stage: chart + fisheye keyboard */}
        <div className="relative mx-auto mt-14 max-w-6xl px-2">
          <div className="pointer-events-none relative z-10 mx-auto w-full max-w-[440px] px-4 animate-float">
            <WickCard />
          </div>
          <div className="relative z-0 -mt-6 overflow-hidden sm:-mt-24">
            <Keyboard className="relative left-1/2 block w-[230%] max-w-none -translate-x-1/2 sm:w-full" />
          </div>
        </div>
      </section>

      {/* ——— Ember band ——— */}
      <section className="relative bg-ember text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3 sm:px-6">
          {[
            ["$19B+", "liquidated in 24 hours on Oct 10–11, 2025 — the largest liquidation event in crypto history."],
            ["1 minute", "Servo’s markets settle on Binance 1-minute candles, so the wick that liquidates you also triggers your shield."],
            ["1 wallet", "Your perp and your shield sit side by side on Solana. One signature. No custody."],
          ].map(([k, v]) => (
            <div key={k}>
              <div className="font-display text-[40px] font-extrabold tracking-[-0.03em]">{k}</div>
              <p className="mt-2 text-[14.5px] leading-relaxed text-white/70">{v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ——— Before / after ——— */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">The wick</div>
            <h2 className="font-display mt-3 text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[52px]">
              Right about the trade. Wrong about one minute.
            </h2>
            <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-muted">
              Long SOL at $130, $100 margin, 10×. Liquidation at $117. A sudden wick tags $116, takes everything, then SOL
              climbs to $135. Every trader knows this feeling. Servo is the fix.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="panel p-6">
              <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.16em] text-loss">
                <span className="hazard h-2.5 w-6 rounded-sm" /> Without Servo
              </div>
              <div className="num mt-4 text-[44px] font-semibold text-loss">−$100</div>
              <p className="mt-2 text-[14px] text-muted">Liquidated. Out of the trade while price recovers without you.</p>
            </div>
            <div className="panel relative overflow-hidden p-6 ring-2 ring-brand">
              <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.16em] text-brand">
                <LogoMark size={16} /> With a $10 shield
              </div>
              <div className="num mt-4 text-[44px] font-semibold text-ink">−$10</div>
              <p className="mt-2 text-[14px] text-muted">
                The shield pays <span className="font-semibold text-gain">$100</span>. You keep your capital and re-enter.
              </p>
            </div>
            <p className="text-[12px] text-faint sm:col-span-2">Illustrative numbers. Live prices are quoted in the app.</p>
          </div>
        </div>
      </section>

      {/* ——— How it works ——— */}
      <section id="how" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="text-center">
          <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">How it works</div>
          <h2 className="font-display mx-auto mt-3 max-w-3xl text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[52px]">
            Liquidation is a yes-or-no question. We <Selected>answer</Selected> it for you.
          </h2>
        </div>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.key} className="panel p-7">
              <span className="key-paper font-display h-12 w-12 text-[20px] font-extrabold">{s.key}</span>
              <div className="font-display mt-6 text-[22px] font-bold leading-snug tracking-[-0.02em]">{s.title}</div>
              <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ——— Meaning ——— */}
      <section id="meaning" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="panel grid overflow-hidden md:grid-cols-[1.1fr_1fr]">
          <div className="p-8 sm:p-12">
            <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-brand">Why the name</div>
            <div className="font-display mt-4 text-[64px] font-extrabold leading-none tracking-[-0.04em] sm:text-[96px]">
              servō
            </div>
            <div className="num mt-3 text-[14px] text-muted">/ˈser.woː/ · Latin · verb</div>
            <ol className="mt-6 space-y-2 text-[16px] leading-relaxed">
              <li>
                <span className="font-semibold">1.</span> I save, I rescue.
              </li>
              <li>
                <span className="font-semibold">2.</span> I preserve, I keep safe.
              </li>
              <li>
                <span className="font-semibold">3.</span> I watch over.
              </li>
            </ol>
          </div>
          <div className="flex flex-col justify-between bg-ember p-8 text-white sm:p-12">
            <LogoMark size={64} />
            <div>
              <p className="font-display mt-10 text-[28px] font-bold leading-snug tracking-[-0.02em]">
                Built on Solana, where your perp and its protection live in the same wallet.
              </p>
              <ul className="mt-6 space-y-2.5 text-[14.5px] text-white/75">
                {[
                  "Daily, weekly, monthly and yearly cover for BTC, ETH and SOL",
                  "Auto-detects Jupiter Perps positions",
                  "Works with a perp from any exchange",
                  "Live Jupiter quote before you sign — non-custodial",
                ].map((t) => (
                  <li key={t} className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ——— FAQ ——— */}
      <section className="mx-auto max-w-3xl px-4 pb-24 sm:px-6">
        <h2 className="font-display text-center text-[38px] font-extrabold tracking-[-0.035em]">Questions</h2>
        <div className="panel mt-8 divide-y divide-line">
          {faqs.map((f) => (
            <details key={f.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold">
                {f.q}
                <span className="key-paper h-8 w-8 shrink-0 text-[16px] transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-16 flex flex-col items-center gap-6 text-center">
          <h3 className="font-display text-[40px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[56px]">
            Trade with a <Selected>floor</Selected> under you.
          </h3>
          <Link href="/app" className="key h-14 px-8 text-[16px]">
            Launch Servo
          </Link>
        </div>
      </section>

      {/* ——— Footer band ——— */}
      <footer className="bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <LogoMark size={36} />
            <div>
              <div className="font-display text-[22px] font-extrabold tracking-[-0.03em]">servo</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/50">Save your position</div>
            </div>
          </div>
          <p className="max-w-xl text-[12px] leading-relaxed text-white/50">
            Servo is an interface to third-party prediction markets on Solana. Shields are prediction-market positions, not
            insurance policies. Payouts depend on market resolution rules. Trading involves risk; only use funds you can
            afford to lose. Not available where prohibited.
          </p>
        </div>
      </footer>
    </div>
  );
}
