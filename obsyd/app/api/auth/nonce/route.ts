import { randomBytes } from "node:crypto";
import { originOf } from "@/lib/env";
import { json, route } from "@/lib/http";
import { sign } from "@/lib/session";
import { pk } from "@/lib/solana";
export const dynamic = "force-dynamic";
/** The words a wallet signs to prove it is here. They cost nothing and send nothing. */
export const GET = route(async (req: Request) => {
  const wallet = pk(new URL(req.url).searchParams.get("wallet"), "wallet").toBase58(), host = new URL(originOf(req)).host;
  const message = `${host} wants you to sign in with your Solana wallet:\n${wallet}\n\nSign in to Obsyd. This costs nothing and sends no transaction.\n\nNonce: ${randomBytes(12).toString("hex")}\nIssued at: ${new Date().toISOString()}`;
  return json({ message, token: sign({ wallet, message, exp: Date.now() + 5 * 6e4 }) });
});
