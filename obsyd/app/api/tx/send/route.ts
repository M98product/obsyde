import { Said, body, json, route } from "@/lib/http";
import { relay } from "@/lib/fees";
import { getSession } from "@/lib/session";
import { forget } from "@/lib/solana";
export const dynamic = "force-dynamic"; export const maxDuration = 60;
export const POST = route(async (req: Request) => { const s = await getSession(); if (!s.wallet) throw new Said("Connect your wallet first.", 401, { need: "wallet" }); const r = await relay(s.wallet, (await body(req)).txs); forget("vault:"); forget("live:"); return json(r); });
