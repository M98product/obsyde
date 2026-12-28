// One connection to Solana and the official pump.fun SDK on top of it.
import { Connection, PublicKey } from "@solana/web3.js";
import { OnlinePumpSdk } from "@pump-fun/pump-sdk";
import { env } from "./env";
import { Said } from "./http";

const g = globalThis as unknown as { __obsydConn?: { url: string; c: Connection; sdk: OnlinePumpSdk } };
function both() {
  const url = env.rpc();
  if (g.__obsydConn?.url !== url) { const c = new Connection(url, { commitment: "confirmed", disableRetryOnRateLimit: true }); g.__obsydConn = { url, c, sdk: new OnlinePumpSdk(c) }; }
  return g.__obsydConn!;
}
export const conn = () => both().c;
export const sdk = () => both().sdk;

export const isAddress = (s: unknown): s is string => { if (typeof s !== "string" || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false; try { return new PublicKey(s).toBytes().length === 32; } catch { return false; } };
export const pk = (s: unknown, what = "address") => { if (!isAddress(s)) throw new Said(`This is not a Solana ${what}.`); return new PublicKey(s); };

/** Keeps an answer for a while; one question at a time per key. A failed question keeps the last good answer. */
const kept = new Map<string, { at: number; v: unknown; p?: Promise<unknown> }>();
export async function cached<T>(key: string, ms: number, f: () => Promise<T>): Promise<T> {
  const k = kept.get(key), now = Date.now();
  if (k && k.v !== undefined && now - k.at < ms) return k.v as T;
  if (k?.p) return (k.v !== undefined ? k.v : await k.p) as T;
  const p = f().then((v) => { kept.set(key, { at: Date.now(), v }); return v; }, (e) => { const was = kept.get(key); if (was) delete was.p; if (was?.v !== undefined) return was.v as T; kept.delete(key); throw e; });
  kept.set(key, { at: k?.at ?? 0, v: k?.v, p });
  return k?.v !== undefined ? (k.v as T) : p;
}
export const forget = (prefix: string) => { for (const k of kept.keys()) if (k.startsWith(prefix)) kept.delete(k); };

/** Price of SOL in dollars, from two public sources. */
export const solPrice = () => cached("sol", 60_000, async () => {
  const tries: [string, (j: any) => number][] = [
    ["https://lite-api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112", (j) => j?.So11111111111111111111111111111111111111112?.usdPrice],
    ["https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd", (j) => j?.solana?.usd],
    ["https://api.coinbase.com/v2/prices/SOL-USD/spot", (j) => Number(j?.data?.amount)],
  ];
  for (const [url, read] of tries) { try { const r = await fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" }); const p = Number(read(await r.json())); if (p > 0) return p; } catch {} }
  throw new Error("no price");
}).catch(() => null as number | null);
