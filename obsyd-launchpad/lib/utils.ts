import { formatEther } from "viem";
import { CURVE_SUPPLY, TOTAL_SUPPLY } from "./config";

export type Coin = {
  creator: `0x${string}`;
  charityId: number;
  feeBps: number;
  charityShare: number;
  platformShare: number;
  createdAt: bigint;
  complete: boolean;
  migrated: boolean;
  virtualEth: bigint;
  virtualTokens: bigint;
  realEth: bigint;
  realTokens: bigint;
  donated: bigint;
  creatorEarned: bigint;
  volume: bigint;
  trades: number;
  pair: `0x${string}`;
};

export type Meta = {
  image: string;
  description: string;
  twitter: string;
  telegram: string;
  website: string;
};

export type Charity = {
  name: string;
  website: string;
  wallet: `0x${string}`;
  active: boolean;
  donated: bigint;
};

export const ZERO = "0x0000000000000000000000000000000000000000";

/** prix d'un token en ETH */
export const priceEth = (c: Pick<Coin, "virtualEth" | "virtualTokens">) =>
  Number(c.virtualEth) / Number(c.virtualTokens);

export const mcapEth = (c: Pick<Coin, "virtualEth" | "virtualTokens">) => priceEth(c) * TOTAL_SUPPLY;

export const progress = (c: Pick<Coin, "realTokens" | "complete">) =>
  c.complete ? 100 : Math.min(100, (Number(CURVE_SUPPLY - c.realTokens) / Number(CURVE_SUPPLY)) * 100);

export const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export const pct = (bps: number) => `${(bps / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

export function fmtEth(v: bigint | number, digits = 4) {
  const n = typeof v === "bigint" ? Number(formatEther(v)) : v;
  if (n === 0) return "0";
  if (Math.abs(n) < 0.0001) return n.toExponential(2);
  return n.toLocaleString("fr-FR", { maximumFractionDigits: digits });
}

export function fmtUsd(n: number) {
  if (!isFinite(n)) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  if (n > 0 && n < 0.01) return `<$0.01`;
  return `$${n.toFixed(2)}`;
}

export const eth2usd = (v: bigint, ethUsd: number) => Number(formatEther(v)) * ethUsd;

export function fmtTokens(v: bigint) {
  const n = Number(formatEther(v));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

export function ago(ts: bigint | number) {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - Number(ts)));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}j`;
}

export function link(u: string, kind: "twitter" | "telegram" | "website") {
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  if (kind === "twitter" && !u.includes(".")) return `https://x.com/${u.replace(/^@/, "")}`;
  if (kind === "telegram" && !u.includes(".")) return `https://t.me/${u.replace(/^@/, "")}`;
  return `https://${u}`;
}

/** couleur stable dérivée d'une adresse (avatars de wallets) */
export function addrHue(a: string) {
  let h = 0;
  for (let i = 2; i < a.length; i++) h = (h * 31 + a.charCodeAt(i)) % 360;
  return h;
}

export function errMsg(e: unknown): string {
  const m = (e as { shortMessage?: string; message?: string })?.shortMessage || (e as Error)?.message || String(e);
  if (/User rejected|denied/i.test(m)) return "Transaction annulée.";
  if (/insufficient funds/i.test(m)) return "Pas assez d'ETH pour cette transaction.";
  if (/Slippage/i.test(m)) return "Le prix a bougé, réessaie.";
  if (/BadCharity/i.test(m)) return "Association invalide ou désactivée.";
  if (/BadParams/i.test(m)) return "Paramètres invalides (vérifie le nom, le symbole et l'image).";
  return m.split("\n")[0].slice(0, 180);
}
