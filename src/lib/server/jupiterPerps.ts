import "server-only";
import { BorshAccountsCoder, BN, type Idl } from "@coral-xyz/anchor";
import { Connection, PublicKey } from "@solana/web3.js";
import idlJson from "./jupiter-perps-idl.json";
import type { AssetSymbol } from "../assets";
import type { PerpPosition } from "../shield";

// Jupiter Perpetuals on-chain constants (see Jupiter's published IDL parsing reference).
const PROGRAM_ID = new PublicKey("PERPHjGBqRHArX4DySjwM6UJHiR3sWAatqfdBS2qQJu");
const JLP_POOL = new PublicKey("5BUwFW4nRbftYTDMbgxykoFWqWHPzahFSNAaaaJtVKsq");
const CUSTODY: Record<AssetSymbol | "USDC" | "USDT", PublicKey> = {
  SOL: new PublicKey("7xS2gz2bTp3fwCC7knJvUWTEU9Tycczu6VhJYKgi1wdz"),
  ETH: new PublicKey("AQCGyheWPLeo6Qp9WpYS9m3Qj479t7R636N9ey1rEjEn"),
  BTC: new PublicKey("5Pv3gM9JrFFH883SWAhvJC9RPYmo8UNxuFtv5bMMALkm"),
  USDC: new PublicKey("G18jKKXQwBbrHeiK3C9MRXhkHsLHf7XgCSisykV46EZa"),
  USDT: new PublicKey("4vkNeXiYEUizLdrpdPS1eC2mccyM4NUPRtERrk6ZETkk"),
};
const ASSET_BY_CUSTODY = new Map<string, AssetSymbol>([
  [CUSTODY.SOL.toBase58(), "SOL"],
  [CUSTODY.ETH.toBase58(), "ETH"],
  [CUSTODY.BTC.toBase58(), "BTC"],
]);

const BPS = new BN(10_000);
const RATE_POWER = new BN(1_000_000_000);
const USD_DECIMALS = 1_000_000;

const coder = new BorshAccountsCoder(idlJson as unknown as Idl);

function decode<T>(name: string, data: Buffer): T | null {
  for (const n of [name, name.charAt(0).toLowerCase() + name.slice(1)]) {
    try {
      return coder.decode(n, data) as T;
    } catch {
      /* try next casing */
    }
  }
  return null;
}

interface RawPosition {
  owner: PublicKey;
  custody: PublicKey;
  collateralCustody: PublicKey;
  side: { long?: object; short?: object };
  price: BN;
  sizeUsd: BN;
  collateralUsd: BN;
  cumulativeInterestSnapshot: BN;
}

interface RawCustody {
  pricing: { tradeImpactFeeScalar: BN; maxLeverage: BN };
  decreasePositionBps: BN;
  fundingRateState: { cumulativeInterestRate: BN };
}

function positionPda(owner: PublicKey, custody: PublicKey, collateral: PublicKey, side: "long" | "short") {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("position"),
      owner.toBuffer(),
      JLP_POOL.toBuffer(),
      custody.toBuffer(),
      collateral.toBuffer(),
      Buffer.from([side === "long" ? 1 : 2]),
    ],
    PROGRAM_ID,
  )[0];
}

/** Every position slot a wallet can have: longs use the asset as collateral, shorts use USDC or USDT. */
export function candidatePdas(owner: PublicKey) {
  const out: { address: PublicKey; asset: AssetSymbol; side: "long" | "short" }[] = [];
  for (const asset of ["SOL", "ETH", "BTC"] as AssetSymbol[]) {
    out.push({ address: positionPda(owner, CUSTODY[asset], CUSTODY[asset], "long"), asset, side: "long" });
    for (const stable of ["USDC", "USDT"] as const) {
      out.push({ address: positionPda(owner, CUSTODY[asset], CUSTODY[stable], "short"), asset, side: "short" });
    }
  }
  return out;
}

const divCeil = (a: BN, b: BN) => {
  const dm = a.divmod(b);
  if (dm.mod.isZero()) return dm.div;
  return dm.div.isNeg() ? dm.div.subn(1) : dm.div.addn(1);
};

/** Port of Jupiter's reference liquidation-price calculation. Returns price in 1e6 USD units. */
export function liquidationPrice(p: RawPosition, custody: RawCustody | null, collateralCustody: RawCustody | null): BN {
  const isLong = Boolean(p.side.long);
  let totalFeeUsd = new BN(0);
  let maxLeverage = new BN(2_500_000); // 250x in BPS — conservative fallback
  if (custody) {
    maxLeverage = custody.pricing.maxLeverage;
    const impactBps = custody.pricing.tradeImpactFeeScalar.isZero()
      ? new BN(0)
      : divCeil(p.sizeUsd.mul(BPS), custody.pricing.tradeImpactFeeScalar);
    const closeFee = p.sizeUsd.mul(custody.decreasePositionBps.add(impactBps)).div(BPS);
    totalFeeUsd = totalFeeUsd.add(closeFee);
  }
  if (collateralCustody) {
    const borrow = collateralCustody.fundingRateState.cumulativeInterestRate
      .sub(p.cumulativeInterestSnapshot)
      .mul(p.sizeUsd)
      .div(RATE_POWER);
    if (!borrow.isNeg()) totalFeeUsd = totalFeeUsd.add(borrow);
  }
  const maxLoss = p.sizeUsd.mul(BPS).div(maxLeverage).add(totalFeeUsd);
  const margin = p.collateralUsd;
  const diff = maxLoss.sub(margin).abs().mul(p.price).div(p.sizeUsd);
  if (isLong) return maxLoss.gt(margin) ? p.price.add(diff) : p.price.sub(diff);
  return maxLoss.gt(margin) ? p.price.sub(diff) : p.price.add(diff);
}

const toUsd = (b: BN) => Number(b.toString()) / USD_DECIMALS;

export async function readJupiterPerps(owner: string): Promise<PerpPosition[]> {
  const rpc = process.env.RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || "https://api.mainnet-beta.solana.com";
  const connection = new Connection(rpc, "confirmed");
  const ownerKey = new PublicKey(owner);
  const slots = candidatePdas(ownerKey);
  const infos = await connection.getMultipleAccountsInfo(slots.map((s) => s.address));

  const open: { slot: (typeof slots)[number]; pos: RawPosition }[] = [];
  infos.forEach((info, i) => {
    if (!info || !info.owner.equals(PROGRAM_ID)) return;
    const pos = decode<RawPosition>("Position", info.data as Buffer);
    if (pos && pos.sizeUsd.gtn(0)) open.push({ slot: slots[i], pos });
  });
  if (open.length === 0) return [];

  const custodyKeys = Array.from(
    new Set(open.flatMap(({ pos }) => [pos.custody.toBase58(), pos.collateralCustody.toBase58()])),
  ).map((k) => new PublicKey(k));
  const custodyInfos = await connection.getMultipleAccountsInfo(custodyKeys);
  const custodies = new Map<string, RawCustody | null>();
  custodyKeys.forEach((k, i) => {
    const info = custodyInfos[i];
    custodies.set(k.toBase58(), info ? decode<RawCustody>("Custody", info.data as Buffer) : null);
  });

  return open.map(({ slot, pos }) => {
    const liq = liquidationPrice(
      pos,
      custodies.get(pos.custody.toBase58()) ?? null,
      custodies.get(pos.collateralCustody.toBase58()) ?? null,
    );
    return {
      id: slot.address.toBase58(),
      address: slot.address.toBase58(),
      source: "jupiter" as const,
      asset: ASSET_BY_CUSTODY.get(pos.custody.toBase58()) ?? slot.asset,
      side: pos.side.long ? ("long" as const) : ("short" as const),
      entryPrice: toUsd(pos.price),
      liquidationPrice: toUsd(liq),
      marginUsd: toUsd(pos.collateralUsd),
      sizeUsd: toUsd(pos.sizeUsd),
    };
  });
}
