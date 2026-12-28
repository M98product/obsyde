import { NextResponse } from "next/server";
import { originOf } from "@/lib/env";
import { devCoinOf, devOf, saveDev } from "@/lib/registry";
import { getSession, setSession, takeFlash } from "@/lib/session";
import { store } from "@/lib/store";
import { finish } from "@/lib/x";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const origin = originOf(req), q = new URL(req.url).searchParams, f = await takeFlash<{ state: string; verifier: string; back: string }>("obsyd_x");
  const to = (how: string) => { const back = f?.back ?? "/"; return NextResponse.redirect(new URL(`${back}${back.includes("?") ? "&" : "?"}x=${how}`, origin)); };
  if (!f || !q.get("code") || q.get("state") !== f.state) return to(q.get("error") === "access_denied" ? "denied" : "failed");
  try {
    const x = await finish(origin, q.get("code")!, f.verifier), s = await getSession();
    if (s.wallet && store().durable) {
      const dev = await devOf(s.wallet, true);
      if (dev?.x && dev.x.id !== x.id && (await devCoinOf(s.wallet, true))) return to("locked"); // a dev coin was made under another X
      const r = await saveDev(s.wallet, x); if (r.taken) return to("taken");
    }
    await setSession({ wallet: s.wallet, x }); return to("ok");
  } catch (e) { console.error("[obsyd] x", e); return to("failed"); }
}
