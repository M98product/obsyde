// What the pages ask for, put together from the registry and from Solana.
import { liveOf, type Live } from "./market";
import { CA } from "./official";
import { OFFICIAL, allCoins, allDevs, slugOf, type Coin, type Dev } from "./registry";
import { solPrice } from "./solana";

export type CoinView = Coin & { mcap: number | null; mcapSol: number | null; price: number | null; bonded: boolean; progress: number; found: boolean };
export type DevView = {
  id: string; wallet: string; x: Dev["x"]; t: number;
  coin: CoinView | null; projects: CoinView[];
  total: number; bonded: number; top: number | null;
  /** Market cap of everything paired with the dev coin, in dollars. */
  paired: number | null;
};

const view = (c: Coin, l: Live | undefined, usd: number | null): CoinView => ({ ...c, mcapSol: l?.mcapSol ?? null, mcap: l?.mcapSol != null && usd ? l.mcapSol * usd : null, price: l?.priceSol != null && usd ? l.priceSol * usd : null, bonded: !!l?.bonded, progress: l?.progress ?? 0, found: !!l?.found });

export async function devViews(): Promise<{ devs: DevView[]; sol: number | null; live: boolean }> {
  const [coins, devs, usd] = await Promise.all([allCoins(), allDevs(), solPrice()]);
  let live = new Map<string, Live>(), ok = true;
  try { live = await liveOf(coins.map((c) => c.mint)); } catch { ok = false; }
  const by = new Map<string, Coin[]>(); for (const c of coins) by.set(c.creator, [...(by.get(c.creator) ?? []), c]);
  const known = new Map(devs.map((d) => [d.wallet, d]));
  const out: DevView[] = [...by].map(([wallet, list]) => {
    const own = list.some((c) => c.mint === CA), was = known.get(wallet) ?? { wallet, x: null, t: Math.min(...list.map((c) => c.t)) }, d = own && !was.x ? { ...was, x: OFFICIAL } : was, vs = list.map((c) => view(c, live.get(c.mint), usd));
    const coin = vs.find((c) => c.kind === "dev") ?? null, projects = vs.filter((c) => c.kind === "project"), caps = vs.map((c) => c.mcap).filter((m): m is number => m != null);
    return { id: slugOf(d), wallet, x: d.x, t: d.t, coin, projects, total: vs.length, bonded: vs.filter((c) => c.bonded).length, top: caps.length ? Math.max(...caps) : null, paired: projects.some((p) => p.mcap != null) ? projects.reduce((s, p) => s + (p.mcap ?? 0), 0) : projects.length ? null : 0 };
  });
  out.sort((a, b) => (b.coin?.mcap ?? -1) - (a.coin?.mcap ?? -1) || b.projects.length - a.projects.length || a.t - b.t);
  return { devs: out, sol: usd, live: ok };
}
