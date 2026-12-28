import { Said, json, route } from "@/lib/http";
import { feesOf } from "@/lib/fees";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";
export const GET = route(async () => { const s = await getSession(); if (!s.wallet) throw new Said("Connect your wallet first.", 401, { need: "wallet" }); return json(await feesOf(s.wallet)); });
