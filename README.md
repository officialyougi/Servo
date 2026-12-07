# Servo — liquidation protection for perp traders

**Press SAVE on every trade.**

*Servo* (Latin): I save, I preserve, I watch over.

Servo turns Solana prediction markets into insurance for perpetual futures. You tell Servo where your perp gets
liquidated; Servo finds the live "touch" market that pays out if price reaches that level first, sizes it to your
margin, and lets you buy it in one signature. If a wick liquidates you, the shield pays you back.

Built for the Solana **Perps and Prediction Markets** hackathon.

## The problem

Perp traders get "wicked out": price spikes through their liquidation level for seconds, takes the whole margin,
then recovers. On Oct 10–11, 2025 over $19B of positions were liquidated in 24 hours. Centralized exchanges sell
contract insurance (e.g. Bybit Perp Protect); nothing like it exists on-chain on Solana.

## The insight

Liquidation is a yes/no question: *does price touch my level?* Prediction markets already price that question.
Polymarket's "What price will SOL / BTC / ETH hit…" markets — tradable on Solana through Jupiter — resolve YES
the moment any Binance 1-minute candle reaches the strike. That is exactly the event that liquidates a perp.

## How it works

1. **Position** — Servo reads your open Jupiter Perps positions straight from chain (PDA derivation + Jupiter's
   liquidation formula), or you enter a perp from any venue (Drift, Hyperliquid, Binance, Bybit…).
2. **Strike selection** — for each timeframe (today / this week / this month / this year) Servo picks the touch
   strike that fires at or before liquidation (`↓` strikes for longs, `↑` for shorts), and flags "partial cover"
   when only strikes beyond liquidation exist.
3. **Sizing** — cover 25 / 50 / 100% of margin, or "break-even" mode that also refunds the premium. Jupiter's
   $5 minimum and fees are accounted for; the exact price comes from a live Jupiter quote before signing.
4. **Buy** — one wallet signature. Orders go from the user's browser to Jupiter's Prediction API so regional
   rules apply to the user. The shield is a YES position in the user's own wallet — non-custodial.
5. **My shields** — live distance-to-trigger, triggered/expired status, and one-click claim.

## Why Solana

The perp and the shield are both Solana assets in one wallet, bought in seconds for cents. Hyperliquid has deep
perps but no touch markets; Polymarket's native venue lives on another chain from Solana's perps.

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind v4
- Solana Wallet Adapter (Wallet Standard: Phantom, Solflare, Backpack…)
- Jupiter Prediction API (markets, orders, execute, positions, claim)
- Jupiter Perps on-chain decoding with `@coral-xyz/anchor` (trimmed IDL)
- Binance public market data for live prices (the markets' resolution source)

## Run locally

```bash
npm install
cp .env.example .env.local   # optional keys
npm run dev
```

| Variable | Purpose |
| --- | --- |
| `JUP_API_KEY` | Jupiter developer key — higher rate limits; required for claims |
| `RPC_URL` | Server RPC (e.g. Helius) for reading Jupiter Perps positions |
| `NEXT_PUBLIC_RPC_URL` | Browser RPC for sending claim transactions |

Tests: `npm test`

## Honest limits

- Strikes are discrete; Servo shows the gap between trigger and liquidation.
- Touch markets settle on Binance 1-minute candles; your perp venue may use a different oracle (basis risk).
- Some strikes are thin; Servo flags wide spreads.
- Jupiter Prediction is not available in the US, South Korea or Australia.

Shields are prediction-market positions, not insurance policies. Trading involves risk.
