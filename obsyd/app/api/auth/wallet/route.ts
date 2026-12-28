import bs58 from "bs58";
import nacl from "tweetnacl";
import { Said, body, json, route } from "@/lib/http";
import { meOf } from "@/lib/me";
import { devOf, saveDev } from "@/lib/registry";
import { getSession, setSession, verify } from "@/lib/session";
import { pk } from "@/lib/solana";
import { store } from "@/lib/store";
export const dynamic = "force-dynamic";
export const POST = route(async (req: Request) => {
  const b = await body(req), t = verify<{ wallet: string; message: string }>(String(b.token ?? ""));
  if (!t) throw new Said("This sign-in took too long. Try again.", 409);
  let sig: Uint8Array; try { sig = bs58.decode(String(b.signature)); } catch { throw new Said("The signature could not be read."); }
  if (sig.length !== 64 || !nacl.sign.detached.verify(new TextEncoder().encode(t.message), sig, pk(t.wallet).toBytes())) throw new Said("This signature is not the one of this wallet.", 401);
  const s = await getSession(); let note: string | null = null, x = s.x;
  // the wallet brings back the X it was linked to; an X that came first is linked to it now
  if (store().durable) {
    const dev = await devOf(t.wallet, true).catch(() => null);
    if (x && (!dev?.x || dev.x.id !== x.id)) { const r = await saveDev(t.wallet, x); if (r.taken) { note = `@${x.handle} is already linked to another wallet, so it was left out.`; x = dev?.x ?? null; } }
    else if (!x) { x = dev?.x ?? null; if (!dev) await saveDev(t.wallet, undefined); }
  }
  const next = { wallet: t.wallet, x }; await setSession(next);
  return json({ ...(await meOf(next)), note });
});
