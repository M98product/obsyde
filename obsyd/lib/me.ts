import { env } from "./env";
import { coinsBy, devOf, slugOf } from "./registry";
import type { Session } from "./session";
import { store } from "./store";

/** What the pages know of whoever is here. */
export async function meOf(s: Session) {
  const coins = s.wallet ? await coinsBy(s.wallet).catch(() => []) : [], dev = s.wallet ? await devOf(s.wallet).catch(() => null) : null;
  const x = s.x ?? dev?.x ?? null;
  return { wallet: s.wallet, x, id: s.wallet ? slugOf({ wallet: s.wallet, x }) : null, coin: coins.find((c) => c.kind === "dev") ?? null, projects: coins.filter((c) => c.kind === "project").length, xOn: env.xOn(), storage: store().durable };
}
