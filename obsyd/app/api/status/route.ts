import { env, originOf } from "@/lib/env";
import { json, route } from "@/lib/http";
import { options } from "@/lib/launch";
import { secretIsStable } from "@/lib/session";
import { conn } from "@/lib/solana";
import { store } from "@/lib/store";
import { callbackOf } from "@/lib/x";
export const dynamic = "force-dynamic";
/** What is switched on, for the owner of the site. Nothing secret is shown. */
export const GET = route(async (req: Request) => {
  const s = store(), t0 = Date.now(); let rpc: { ok: boolean; ms?: number; error?: string };
  try { await conn().getLatestBlockhash("confirmed"); rpc = { ok: true, ms: Date.now() - t0 }; } catch (e) { rpc = { ok: false, error: String((e as Error).message).slice(0, 140) }; }
  let write = false; try { await s.set("sys/ping", { t: Date.now() }); write = !!(await s.get("sys/ping")); } catch {}
  const o = rpc.ok ? await options() : null;
  return json({
    storage: { kind: s.kind, durable: s.durable, works: write },
    rpc: { ...rpc, public: env.rpcIsPublic() },
    x: { on: env.xOn(), secret: !!env.xSecret(), callback: callbackOf(originOf(req)) },
    session: { stable: secretIsStable(), own: !!env.sessionSecret() },
    pump: o && o.ok ? { pairs: o.pairs, ownFee: o.ownFee, holders: o.holders } : null,
    site: originOf(req),
  });
});
