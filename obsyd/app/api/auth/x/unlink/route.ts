import { Said, json, route } from "@/lib/http";
import { meOf } from "@/lib/me";
import { devCoinOf, unlinkX } from "@/lib/registry";
import { getSession, setSession } from "@/lib/session";
import { store } from "@/lib/store";
export const dynamic = "force-dynamic";
export const POST = route(async () => {
  const s = await getSession();
  if (s.wallet && store().durable) { if (await devCoinOf(s.wallet, true)) throw new Said("Your dev coin was made under this X account, so it stays linked.", 409); await unlinkX(s.wallet); }
  const next = { wallet: s.wallet, x: null }; await setSession(next); return json(await meOf(next));
});
