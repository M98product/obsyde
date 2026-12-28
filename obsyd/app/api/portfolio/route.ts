import { json, route } from "@/lib/http";
import { holdings } from "@/lib/fees";
import { allCoins } from "@/lib/registry";
import { pk } from "@/lib/solana";
import { devViews } from "@/lib/views";
export const dynamic = "force-dynamic";
/** The dev coins and projects a wallet holds, with the devs behind them. Any wallet can be looked at: it is all public on Solana. */
export const GET = route(async (req: Request) => {
  const wallet = pk(new URL(req.url).searchParams.get("wallet"), "wallet").toBase58(), coins = (await allCoins()).slice(0, 400);
  const [h] = await holdings([wallet], coins), all = await devViews(), by = new Map(all.devs.flatMap((d) => [...(d.coin ? [d.coin] : []), ...d.projects].map((c) => [c.mint, { c, d }] as const)));
  const held = h.coins.map((x) => { const e = by.get(x.mint); return e ? { mint: x.mint, amount: x.amount, value: e.c.price != null ? x.amount * e.c.price : null, share: x.amount / 1e9 * 100, coin: e.c, dev: { id: e.d.id, wallet: e.d.wallet, x: e.d.x, projects: e.d.projects.length } } : null; }).filter(Boolean);
  return json({ wallet, sol: all.sol, held });
});
