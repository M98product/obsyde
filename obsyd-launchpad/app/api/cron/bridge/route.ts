import { NextResponse } from "next/server";
import { runKeeper } from "@/lib/keeper";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tâche automatique (Vercel Cron) : envoie les dons gardés et transfère vers Solana.
 * Protégée par CRON_SECRET : Vercel envoie "Authorization: Bearer <CRON_SECRET>".
 * Lancement manuel : /api/cron/bridge?key=<CRON_SECRET>
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const key = new URL(req.url).searchParams.get("key");
  if (!secret || (auth !== `Bearer ${secret}` && key !== secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await runKeeper();
    return NextResponse.json({ ok: true, at: new Date().toISOString(), ...result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
