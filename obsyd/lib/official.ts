// Reading a pump.fun coin that was not created here, and the official coin of the site (its address is in CA.txt).
import { PublicKey } from "@solana/web3.js";
import { NATIVE_MINT, TOKEN_2022_PROGRAM_ID, getTokenMetadata } from "@solana/spl-token";
import { PUMP_SDK, bondingCurvePda, type BondingCurve } from "@pump-fun/pump-sdk";
import type { Coin } from "./registry";
import { conn, isAddress } from "./solana";
import { store } from "./store";

export const CA = process.env.NEXT_PUBLIC_CA ?? "";
const clean = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

/** What Solana says of a pump.fun coin; null when it is not one. */
export async function readCoin(mint: PublicKey): Promise<{ curve: BondingCurve; coin: Omit<Coin, "kind" | "xid" | "t"> } | null> {
  const [curveInfo, mintInfo] = await conn().getMultipleAccountsInfo([bondingCurvePda(mint), mint]), curve = curveInfo ? PUMP_SDK.decodeBondingCurveNullable(curveInfo) : null;
  if (!curve || !mintInfo) return null;
  const m = mint.toBase58(), sol = curve.quoteMint.equals(PublicKey.default) || curve.quoteMint.equals(NATIVE_MINT), t22 = mintInfo.owner.equals(TOKEN_2022_PROGRAM_ID);
  let name = m.slice(0, 4) + "…" + m.slice(-4), symbol = "COIN", uri = "", image: string | null = null;
  if (t22) { const md = await getTokenMetadata(conn(), mint, "confirmed", TOKEN_2022_PROGRAM_ID).catch(() => null); if (md) { name = clean(md.name, 32) || name; symbol = clean(md.symbol, 13) || symbol; uri = md.uri; } }
  if (/^https:\/\//.test(uri)) { try { const j = await (await fetch(uri, { signal: AbortSignal.timeout(6000) })).json(); if (typeof j.image === "string" && /^https:\/\//.test(j.image)) image = j.image; if (!t22) { name = clean(j.name, 32) || name; symbol = clean(j.symbol, 13) || symbol; } } catch {} }
  return { curve, coin: { mint: m, name, symbol, image, uri, creator: curve.creator.toBase58(), quote: sol ? null : curve.quoteMint.toBase58(), program: mintInfo.owner.toBase58(), feeBps: Number(curve.creatorFeeBps.toString()), holders: curve.isHolderReward, linked: true, sig: null } };
}

let kept: Coin | null = null, tried = 0;
/** The official coin, as a dev coin of the wallet that created it. Asked again every half minute until Solana answers. */
export async function officialCoin(): Promise<Coin | null> {
  if (!isAddress(CA)) return null; if (kept || Date.now() - tried < 30_000) return kept; tried = Date.now();
  try {
    const r = await readCoin(new PublicKey(CA)); if (!r) return null;
    // when it was created, as pump.fun says; otherwise when this site first saw it
    let t = 0; try { const j = await (await fetch(`https://frontend-api-v3.pump.fun/coins/${CA}`, { signal: AbortSignal.timeout(4000) })).json(); t = Number(j.created_timestamp) || 0; } catch {}
    if (!t) { const k = "official/" + CA; t = (await store().get<{ t: number }>(k).catch(() => null))?.t ?? 0; if (!t) { t = Date.now(); await store().set(k, { t }).catch(() => {}); } }
    return (kept = { ...r.coin, kind: "dev", xid: null, t });
  } catch (e) { console.error("[obsyd] official coin", e); return null; }
}
