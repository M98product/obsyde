// The registry: which wallet is which dev, which X goes with it, and the coins launched or linked here.
// A coin is written once and never changed, a dev only when its X is linked or unlinked.
import { CA, officialCoin } from "./official";
import { store } from "./store";
import type { XUser } from "./session";

export type Coin = {
  mint: string; kind: "dev" | "project"; name: string; symbol: string; image: string | null; uri: string;
  /** The wallet that created it on pump.fun. */
  creator: string;
  /** The coin it is traded against; null for SOL. */
  quote: string | null;
  /** The token program of the mint. */
  program: string;
  /** Creator fee chosen at creation, in basis points; 0 when pump.fun's schedule applies. */
  feeBps: number;
  /** Its creator fee goes to its holders. */
  holders: boolean;
  /** The X account of the dev when it was made. */
  xid: string | null;
  /** Created somewhere else, then linked here by its creator. */
  linked: boolean;
  sig: string | null; t: number;
};
export type Dev = { wallet: string; x: XUser | null; t: number };

type Reg = { coins: Map<string, Coin>; at: number; devs: Map<string, Dev>; devsAt: number; busy?: Promise<void> };
const g = globalThis as unknown as { __obsydReg?: Reg };
const mem = (): Reg => (g.__obsydReg ??= { coins: new Map(), at: 0, devs: new Map(), devsAt: 0 });

const pool = async <T, R>(items: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> => { const out: R[] = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } })); return out; };

/** Reads what is new in the registry. Coins never change, so only unknown ones are fetched. */
async function sync(force = false) {
  const m = mem(), now = Date.now(); if (!force && now - m.at < 20_000) return;
  if (m.busy) return m.busy;
  m.busy = (async () => {
    const s = store(), [ck, dk] = await Promise.all([s.list("coins/"), s.list("devs/")]);
    const fresh = ck.filter((k) => !m.coins.has(k.slice(6)));
    for (const c of await pool(fresh, 8, (k) => s.get<Coin>(k))) if (c?.mint) m.coins.set(c.mint, c);
    if (force || now - m.devsAt > 30_000 || dk.some((k) => !m.devs.has(k.slice(5)))) {
      const devs = await pool(dk, 8, (k) => s.get<Dev>(k)); m.devs = new Map(devs.filter((d): d is Dev => !!d?.wallet).map((d) => [d.wallet, d])); m.devsAt = Date.now();
    }
    m.at = Date.now();
  })().finally(() => { m.busy = undefined; });
  return m.busy;
}

export async function allCoins(force = false): Promise<Coin[]> { const [own] = await Promise.all([officialCoin(), sync(force)]), l = [...mem().coins.values()].sort((a, b) => b.t - a.t); return own && !mem().coins.has(own.mint) ? [own, ...l] : l; }
export async function coinOf(mint: string): Promise<Coin | null> { await sync(); if (mint === CA) { const own = await officialCoin(); if (own) return mem().coins.get(mint) ?? own; } return mem().coins.get(mint) ?? (await store().get<Coin>("coins/" + mint)); }
export async function coinsBy(wallet: string, force = false): Promise<Coin[]> { return (await allCoins(force)).filter((c) => c.creator === wallet); }
export async function devCoinOf(wallet: string, force = false): Promise<Coin | null> { return (await coinsBy(wallet, force)).find((c) => c.kind === "dev") ?? null; }
export async function devCoinOfX(xid: string, force = false): Promise<Coin | null> { return (await allCoins(force)).find((c) => c.kind === "dev" && c.xid === xid) ?? null; }
export async function addCoin(c: Coin) { const s = store(); if (!(await s.get("coins/" + c.mint))) await s.set("coins/" + c.mint, c); mem().coins.set(c.mint, c); }

export async function devOf(wallet: string, fresh = false): Promise<Dev | null> { if (fresh) { const d = await store().get<Dev>("devs/" + wallet); if (d) mem().devs.set(wallet, d); return d; } await sync(); return mem().devs.get(wallet) ?? null; }
export async function allDevs(): Promise<Dev[]> { await sync(); return [...mem().devs.values()]; }
/** The wallet an X account was linked to. */
export async function walletOfX(xid: string): Promise<string | null> { return (await store().get<{ wallet: string }>("x/" + xid))?.wallet ?? null; }

/** Makes sure the dev exists, with the X that goes with it. Refuses an X that belongs to another wallet. */
export async function saveDev(wallet: string, x: XUser | null | undefined): Promise<{ dev: Dev; taken?: string }> {
  const s = store(), was = await devOf(wallet, true), dev: Dev = was ?? { wallet, x: null, t: Date.now() };
  if (x) {
    const owner = await walletOfX(x.id);
    if (owner && owner !== wallet) return { dev, taken: owner };
    if (dev.x && dev.x.id !== x.id) await s.del("x/" + dev.x.id);
    if (!owner) await s.set("x/" + x.id, { wallet });
    dev.x = x;
  }
  if (!was || x) { await s.set("devs/" + wallet, dev); mem().devs.set(wallet, dev); }
  return { dev };
}
export async function unlinkX(wallet: string) {
  const s = store(), dev = await devOf(wallet, true); if (!dev?.x) return;
  await s.del("x/" + dev.x.id); dev.x = null; await s.set("devs/" + wallet, dev); mem().devs.set(wallet, dev);
}

/** The X account of the site itself. It goes with the official coin, on the word of whoever runs the site. */
export const OFFICIAL: XUser = { id: "official", handle: "Obsydb", name: "Obsyd", image: null };

/** The address of a dev on the site: its X handle when it has one, its wallet otherwise. */
export const slugOf = (d: { wallet: string; x?: XUser | null }) => d.x?.handle ?? d.wallet;
export async function devBySlug(slug: string): Promise<Dev | null> {
  const k = slug.replace(/^@/, "").toLowerCase(), devs = await allDevs();
  const own = await officialCoin(); if (own && k === OFFICIAL.handle.toLowerCase()) return devs.find((d) => d.wallet === own.creator && d.x) ?? { wallet: own.creator, x: OFFICIAL, t: own.t };
  const hit = devs.find((d) => d.wallet === slug) ?? devs.find((d) => d.x?.handle.toLowerCase() === k); if (hit) return hit;
  // a wallet that launched here before it had a profile
  return (await allCoins()).some((c) => c.creator === slug) ? { wallet: slug, x: null, t: 0 } : null;
}
