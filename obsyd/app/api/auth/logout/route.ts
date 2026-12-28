import { json, route } from "@/lib/http";
import { meOf } from "@/lib/me";
import { setSession } from "@/lib/session";
export const dynamic = "force-dynamic";
export const POST = route(async () => { const s = { wallet: null, x: null }; await setSession(s); return json(await meOf(s)); });
