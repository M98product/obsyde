import { NextResponse } from "next/server";

/** An error the visitor can read as it is. */
export class Said extends Error {
  status: number; more: Record<string, unknown>;
  constructor(message: string, status = 400, more: Record<string, unknown> = {}) { super(message); this.status = status; this.more = more; }
}
export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, { ...init, headers: { "cache-control": "no-store", ...(init?.headers ?? {}) } });

/** Wraps a route: what was `Said` goes back in words, anything else as a plain failure with the reason in the server log. */
export function route<A extends unknown[]>(f: (...a: A) => Promise<Response>) {
  return async (...a: A): Promise<Response> => {
    try { return await f(...a); } catch (e) {
      if (e instanceof Said) return json({ error: e.message, ...e.more }, { status: e.status });
      console.error("[obsyd]", e);
      return json({ error: rpcWords(e) ?? "Something went wrong on our side. Try again." }, { status: 502 });
    }
  };
}
/** What a Solana node refused, in words. */
export function rpcWords(e: unknown): string | null {
  const m = String((e as Error)?.message ?? e);
  if (/429|Too Many Requests|rate limit/i.test(m)) return "The Solana node is busy (rate limit). Try again in a moment.";
  if (/403|Forbidden|not allowed to access/i.test(m)) return "The Solana node refused the request. The site needs its own RPC address (SOLANA_RPC_URL).";
  if (/fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|timeout/i.test(m)) return "The Solana node did not answer. Try again in a moment.";
  return null;
}
export async function body<T = Record<string, unknown>>(req: Request): Promise<T> { try { return (await req.json()) as T; } catch { throw new Said("The request could not be read."); } }
