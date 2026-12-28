// Everything the server reads from its environment, in one place. Nothing here is required to start.
const v = (k: string) => (process.env[k] ?? "").trim();

export const env = {
  rpc: () => v("SOLANA_RPC_URL") || (v("HELIUS_API_KEY") ? `https://mainnet.helius-rpc.com/?api-key=${v("HELIUS_API_KEY")}` : "https://api.mainnet-beta.solana.com"),
  rpcIsPublic: () => !v("SOLANA_RPC_URL") && !v("HELIUS_API_KEY"),
  xId: () => v("X_CLIENT_ID"),
  xSecret: () => v("X_CLIENT_SECRET"),
  xOn: () => !!v("X_CLIENT_ID"),
  siteUrl: () => v("SITE_URL").replace(/\/$/, ""),
  blobToken: () => v("BLOB_READ_WRITE_TOKEN"),
  kvUrl: () => v("KV_REST_API_URL") || v("UPSTASH_REDIS_REST_URL"),
  kvToken: () => v("KV_REST_API_TOKEN") || v("UPSTASH_REDIS_REST_TOKEN"),
  sessionSecret: () => v("SESSION_SECRET"),
  onVercel: () => !!v("VERCEL"),
  /** Priority fee, in micro-lamports per compute unit. */
  priorityFee: () => Math.max(0, Math.min(5_000_000, Number(v("PRIORITY_FEE_MICROLAMPORTS") || 100_000) || 0)),
  xHandle: () => v("NEXT_PUBLIC_X_HANDLE"),
};

/** The public address of the site: the one set by its owner, or the one the request came to. */
export function originOf(req: Request): string {
  if (env.siteUrl()) return env.siteUrl();
  const h = req.headers, host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return new URL(req.url).origin;
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}
