import { formatEther } from "viem";
import { CURVE_SUPPLY, TOTAL_SUPPLY } from "./config";

export type Coin = {
  creator: `0x${string}`;
  charityId: number;
  createdAt: bigint;
  complete: boolean;
  migrated: boolean;
  virtualEth: bigint;
  virtualTokens: bigint;
  realEth: bigint;
  realTokens: bigint;
  donated: bigint;
  volume: bigint;
  image: string;
  description: string;
  pair: `0x${string}`;
};

export type Charity = {
  name: string;
  website: string;
  wallet: `0x${string}`;
  active: boolean;
  donated: bigint;
};

/** prix d'un token en ETH */
export const priceEth = (c: Pick<Coin, "virtualEth" | "virtualTokens">) =>
  Number(c.virtualEth) / Number(c.virtualTokens);

export const mcapEth = (c: Pick<Coin, "virtualEth" | "virtualTokens">) => priceEth(c) * TOTAL_SUPPLY;

export const progress = (c: Pick<Coin, "realTokens">) =>
  Math.min(100, (Number(CURVE_SUPPLY - c.realTokens) / Number(CURVE_SUPPLY)) * 100);

export const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export function fmtEth(v: bigint | number, digits = 4) {
  const n = typeof v === "bigint" ? Number(formatEther(v)) : v;
  if (n === 0) return "0";
  if (n < 0.0001) return n.toExponential(2);
  return n.toLocaleString("fr-FR", { maximumFractionDigits: digits });
}

export function fmtUsd(n: number) {
  if (!isFinite(n)) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}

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

export function errMsg(e: unknown): string {
  const m = (e as { shortMessage?: string; message?: string })?.shortMessage || (e as Error)?.message || String(e);
  if (/User rejected|denied/i.test(m)) return "Transaction annulée.";
  if (/insufficient funds/i.test(m)) return "Pas assez d'ETH pour cette transaction.";
  if (/Slippage/i.test(m)) return "Le prix a bougé, réessaie.";
  return m.split("\n")[0].slice(0, 180);
}
