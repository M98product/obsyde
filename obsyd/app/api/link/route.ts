import { body, json, route } from "@/lib/http";
import { linkCoin } from "@/lib/launch";
import { meOf } from "@/lib/me";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic"; export const maxDuration = 30;
export const POST = route(async (req: Request) => { const s = await getSession(), coin = await linkCoin(s, (await body(req)).mint); return json({ coin, me: await meOf(s) }); });
