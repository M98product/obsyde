// Signing in with X (OAuth 2.0 with PKCE). It only reads who the account is.
import { createHash, randomBytes } from "node:crypto";
import { env } from "./env";
import type { XUser } from "./session";

export const callbackOf = (origin: string) => `${origin}/api/auth/x/callback`;
export function begin(origin: string) {
  const state = randomBytes(16).toString("base64url"), verifier = randomBytes(40).toString("base64url");
  const q = new URLSearchParams({ response_type: "code", client_id: env.xId(), redirect_uri: callbackOf(origin), scope: "users.read tweet.read", state, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" });
  return { state, verifier, url: `https://x.com/i/oauth2/authorize?${q}` };
}
export async function finish(origin: string, code: string, verifier: string): Promise<XUser> {
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (env.xSecret()) headers.authorization = "Basic " + Buffer.from(`${encodeURIComponent(env.xId())}:${encodeURIComponent(env.xSecret())}`).toString("base64");
  const r = await fetch("https://api.x.com/2/oauth2/token", { method: "POST", headers, body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: callbackOf(origin), code_verifier: verifier, client_id: env.xId() }), signal: AbortSignal.timeout(15_000) });
  const t = await r.json().catch(() => ({})); if (!r.ok || !t.access_token) throw new Error("token:" + (t.error ?? r.status));
  const u = await fetch("https://api.x.com/2/users/me?user.fields=profile_image_url", { headers: { authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(15_000) });
  const j = await u.json().catch(() => ({})); if (!u.ok || !j.data?.id) throw new Error("me:" + (j.title ?? u.status));
  return { id: String(j.data.id), handle: String(j.data.username), name: String(j.data.name ?? j.data.username), image: typeof j.data.profile_image_url === "string" ? j.data.profile_image_url.replace("_normal", "_200x200") : null };
}
