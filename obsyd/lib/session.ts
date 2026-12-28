// Who is here: a signed cookie, nothing kept on the server. Also seals what must come back unchanged
// (the ticket of a launch holds the key of the coin's address).
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { env } from "./env";

export type XUser = { id: string; handle: string; name: string; image: string | null };
export type Session = { wallet: string | null; x: XUser | null };

const g = globalThis as unknown as { __obsydSecret?: Buffer };
/** The key of this site. Set SESSION_SECRET to choose it; otherwise it is drawn from what the project already keeps secret. */
export function secret(): Buffer {
  if (g.__obsydSecret) return g.__obsydSecret;
  const from = env.sessionSecret() || env.blobToken() || env.kvToken() || env.xSecret();
  if (from) return (g.__obsydSecret = createHash("sha256").update("obsyd:" + from).digest());
  if (!env.onVercel()) {
    try {
      const dir = path.join(process.cwd(), ".data"), f = path.join(dir, "secret");
      if (!existsSync(f)) { mkdirSync(dir, { recursive: true }); writeFileSync(f, randomBytes(32).toString("hex"), { mode: 0o600 }); }
      return (g.__obsydSecret = createHash("sha256").update("obsyd:" + readFileSync(f, "utf8").trim()).digest());
    } catch {}
  }
  return (g.__obsydSecret = randomBytes(32));
}
export const secretIsStable = () => !!(env.sessionSecret() || env.blobToken() || env.kvToken() || env.xSecret()) || !env.onVercel();

const b64 = (b: Buffer) => b.toString("base64url");
export function sign(payload: unknown): string {
  const body = b64(Buffer.from(JSON.stringify(payload)));
  return body + "." + b64(createHmac("sha256", secret()).update(body).digest());
}
export function verify<T>(token: string | undefined | null): T | null {
  if (!token) return null; const [body, mac] = token.split("."); if (!body || !mac) return null;
  const want = createHmac("sha256", secret()).update(body).digest(), got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try { const p = JSON.parse(Buffer.from(body, "base64url").toString()); if (p.exp && p.exp < Date.now()) return null; return p as T; } catch { return null; }
}
/** Sealed: only this server can read it back. */
export function seal(payload: unknown): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", secret(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(payload), "utf8"), c.final()]);
  return b64(Buffer.concat([iv, c.getAuthTag(), data]));
}
/** `grace`: how long past its time it is still read. */
export function unseal<T>(token: string | undefined | null, grace = 0): T | null {
  try {
    const raw = Buffer.from(String(token), "base64url"), d = createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, 12)); d.setAuthTag(raw.subarray(12, 28));
    const p = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8")); if (p.exp && p.exp + grace < Date.now()) return null; return p as T;
  } catch { return null; }
}

const NAME = "obsyd_s", MONTH = 30 * 864e2;
const opts = (maxAge: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge });
export async function getSession(): Promise<Session> {
  const s = verify<Session>((await cookies()).get(NAME)?.value);
  return { wallet: s?.wallet ?? null, x: s?.x ?? null };
}
export async function setSession(s: Session) {
  const jar = await cookies();
  if (!s.wallet && !s.x) jar.set(NAME, "", opts(0)); else jar.set(NAME, sign({ wallet: s.wallet, x: s.x }), opts(MONTH));
}
/** A short-lived value in its own cookie (the state of a sign-in on its way to X and back). */
export async function setFlash(name: string, value: unknown, seconds = 600) { (await cookies()).set(name, sign({ ...(value as object), exp: Date.now() + seconds * 1e3 }), opts(seconds)); }
export async function takeFlash<T>(name: string): Promise<T | null> { const jar = await cookies(), v = verify<T>(jar.get(name)?.value); jar.set(name, "", opts(0)); return v; }
