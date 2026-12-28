// What a coin is worth right now, read from its bonding curve (and from its pool once it has bonded).
import { PublicKey } from "@solana/web3.js";
import { PUMP_SDK, bondingCurvePda, isBondingCurveMigrated, isSolLikeQuoteMint, isStableQuoteMint, type BondingCurve } from "@pump-fun/pump-sdk";
import { cached, conn, sdk, solPrice } from "./solana";

export const SUPPLY = 1e9, DECIMALS = 6, CURVE_SALE = 793_100_000;
export type Live = {
  mint: string; found: boolean;
  /** Its curve is full; `migrated` once its pool exists. */
  bonded: boolean; migrated: boolean;
  /** Share of the curve already sold, 0 to 1. */
  progress: number;
  creator: string | null; quote: string | null;
  /** Price of one coin in its quote, and in SOL (null when its quote could not be priced). */
  price: number; priceSol: number | null; mcapSol: number | null;
  /** Creator fees still on the curve, in the quote's own units. */
  unswept: number; feeBps: number; holders: boolean; depth: number;
};
const none = (mint: string): Live => ({ mint, found: false, bonded: false, migrated: false, progress: 0, creator: null, quote: null, price: 0, priceSol: null, mcapSol: null, unswept: 0, feeBps: 0, holders: false, depth: 0 });
const num = (b: { toString(): string }) => Number(b.toString());
const DEFAULT = PublicKey.default.toBase58();

type Raw = { curve: BondingCurve; pool?: { base: number; quote: number; virtual: number } };
/** Curves of many coins in as few questions as possible; pools only for those that bonded. */
async function raws(mints: string[]): Promise<Map<string, Raw | null>> {
  const out = new Map<string, Raw | null>(), ask = [...new Set(mints)];
  for (let i = 0; i < ask.length; i += 100) {
    const part = ask.slice(i, i + 100), infos = await conn().getMultipleAccountsInfo(part.map((m) => bondingCurvePda(m)));
    part.forEach((m, k) => { const a = infos[k]; let curve: BondingCurve | null = null; try { curve = a ? PUMP_SDK.decodeBondingCurveNullable(a) : null; } catch {} out.set(m, curve ? { curve } : null); });
  }
  await Promise.all([...out].filter(([, r]) => r && isBondingCurveMigrated(r.curve)).map(async ([m, r]) => {
    const p = await cached("pool:" + m, 30_000, async () => { const q = await sdk().fetchPumpQuote(new PublicKey(m)); return q?.curve.pool ? { base: num(q.curve.pool.baseReserves), quote: num(q.curve.pool.quoteReserves), virtual: num(q.curve.pool.virtualQuoteReserves) } : null; }).catch(() => null);
    if (p) r!.pool = p;
  }));
  return out;
}

/** Live figures for these coins. Coins they are quoted in are read with them, down to SOL. */
export async function liveOf(mints: string[]): Promise<Map<string, Live>> {
  const key = [...new Set(mints)].sort();
  if (!key.length) return new Map();
  return cached("live:" + key.join(","), 15_000, async () => {
    const all = new Map<string, Raw | null>(); let need = key;
    for (let depth = 0; depth < 6 && need.length; depth++) {
      const got = await raws(need); need = [];
      for (const [m, r] of got) { all.set(m, r); const q = r && r.curve.quoteMint.toBase58(); if (q && q !== DEFAULT && !isSolLikeQuoteMint(r!.curve.quoteMint) && !isStableQuoteMint(r!.curve.quoteMint) && !all.has(q)) need.push(q); }
    }
    const usd = await solPrice(), done = new Map<string, Live>();
    const price = (m: string): { own: number; sol: number | null } => {
      const r = all.get(m); if (!r) return { own: 0, sol: null };
      const c = r.curve, ratio = r.pool ? (r.pool.base > 0 ? (r.pool.quote + r.pool.virtual) / r.pool.base : 0) : num(c.virtualTokenReserves) > 0 ? num(c.virtualQuoteReserves) / num(c.virtualTokenReserves) : 0;
      if (c.quoteMint.equals(PublicKey.default) || isSolLikeQuoteMint(c.quoteMint)) return { own: ratio / 1e3, sol: ratio / 1e3 }; // lamports per millionth of a coin
      if (isStableQuoteMint(c.quoteMint)) return { own: ratio, sol: usd ? ratio / usd : null };
      const q = c.quoteMint.toBase58(), under = all.get(q) ? price(q).sol : null;
      return { own: ratio, sol: under == null ? null : ratio * under };
    };
    for (const m of all.keys()) {
      const r = all.get(m); if (!r) { done.set(m, none(m)); continue; }
      const c = r.curve, p = price(m), migrated = isBondingCurveMigrated(c), sol = c.quoteMint.equals(PublicKey.default) || isSolLikeQuoteMint(c.quoteMint);
      done.set(m, {
        mint: m, found: true, bonded: c.complete || migrated, migrated, progress: c.complete || migrated ? 1 : Math.max(0, Math.min(1, 1 - num(c.realTokenReserves) / (CURVE_SALE * 10 ** DECIMALS))),
        creator: c.creator.toBase58(), quote: sol ? null : c.quoteMint.toBase58(), price: p.own, priceSol: p.sol, mcapSol: p.sol == null ? null : p.sol * SUPPLY,
        unswept: num(c.creatorFee) / (sol ? 1e9 : 10 ** DECIMALS), feeBps: num(c.creatorFeeBps), holders: c.isHolderReward, depth: c.depth,
      });
    }
    return done;
  });
}
export async function liveOne(mint: string): Promise<Live> { return (await liveOf([mint])).get(mint) ?? none(mint); }
