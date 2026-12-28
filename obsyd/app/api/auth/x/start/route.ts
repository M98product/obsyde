import { NextResponse } from "next/server";
import { env, originOf } from "@/lib/env";
import { setFlash } from "@/lib/session";
import { begin } from "@/lib/x";
export const dynamic = "force-dynamic";
const safe = (to: string | null) => (to && /^\/(?!\/)[\w\-/?=&.%]*$/.test(to) ? to : "/");
export async function GET(req: Request) {
  const origin = originOf(req), back = safe(new URL(req.url).searchParams.get("back"));
  if (!env.xOn()) return NextResponse.redirect(new URL(`${back}${back.includes("?") ? "&" : "?"}x=off`, origin));
  const { url, state, verifier } = begin(origin); await setFlash("obsyd_x", { state, verifier, back });
  return NextResponse.redirect(url);
}
