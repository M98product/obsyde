import { Said, json, route } from "@/lib/http";
import { claimTxs } from "@/lib/fees";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic"; export const maxDuration = 30;
export const POST = route(async () => { const s = await getSession(); if (!s.wallet) throw new Said("Connect your wallet first.", 401, { need: "wallet" }); return json(await claimTxs(s.wallet)); });
