import { Said, body, json, route } from "@/lib/http";
import { holdings } from "@/lib/fees";
import { liveOf } from "@/lib/market";
import { coinsBy } from "@/lib/registry";
import { getSession } from "@/lib/session";
import { isAddress, solPrice } from "@/lib/solana";
export const dynamic = "force-dynamic";
/** What the dev's wallets hold of the dev's own coins. The list of wallets stays in the browser: it is only read here. */
export const POST = route(async (req: Request) => {
  const s = await getSession(); if (!s.wallet) throw new Said("Connect your wallet first.", 401, { need: "wallet" });
  const b = await body<{ wallets?: unknown }>(req), asked = Array.isArray(b.wallets) ? b.wallets.filter(isAddress) : [];
  const wallets = [...new Set([s.wallet, ...asked])].slice(0, 40), coins = await coinsBy(s.wallet);
  const [held, live, sol] = await Promise.all([holdings(wallets, coins), liveOf(coins.map((c) => c.mint)), solPrice()]);
  return json({ sol, coins: coins.map((c) => ({ mint: c.mint, name: c.name, symbol: c.symbol, image: c.image, kind: c.kind, priceSol: live.get(c.mint)?.priceSol ?? null })), wallets: held });
});
