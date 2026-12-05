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
  solana: `0x${string}`;
  active: boolean;
  donated: bigint;
  held: bigint;
  released: bigint;
};

export const ZERO32 = "0x0000000000000000000000000000000000000000000000000000000000000000";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
/** Adresse Solana (base58) → bytes32 hex. Renvoie null si invalide. */
export function solanaToBytes32(addr: string): `0x${string}` | null {
  let n = 0n;
  for (const ch of addr.trim()) {
    const i = B58.indexOf(ch);
    if (i < 0) return null;
    n = n * 58n + BigInt(i);
  }
  const hex = n.toString(16).padStart(64, "0");
  if (hex.length !== 64 || addr.trim().length < 32) return null;
  return `0x${hex}`;
}

/** bytes32 hex → adresse Solana (base58). */
export function bytes32ToSolana(hex: string): string {
  let n = BigInt(hex);
  let out = "";
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (let i = 2; i < hex.length && hex.slice(i, i + 2) === "00"; i += 2) out = "1" + out;
  return out;
}

export type CharityStatus = "collected" | "live" | "solana" | "pending";
/** collected = les dons vont au wallet de dons d'Obsyd, qui les reverse à l'association. */
export const charityStatus = (c: Charity, donationWallet?: string): CharityStatus =>
  c.wallet !== ZERO && donationWallet && c.wallet.toLowerCase() === donationWallet.toLowerCase()
    ? "collected"
    : c.wallet !== ZERO
      ? "live"
      : c.solana !== ZERO32
        ? "solana"
        : "pending";

export const ZERO = "0x0000000000000000000000000000000000000000";

/** prix d'un token en ETH */
export const priceEth = (c: Pick<Coin, "virtualEth" | "virtualTokens">) =>
  Number(c.virtualEth) / Number(c.virtualTokens);

export const mcapEth = (c: Pick<Coin, "virtualEth" | "virtualTokens">) => priceEth(c) * TOTAL_SUPPLY;

export const progress = (c: Pick<Coin, "realTokens" | "complete">) =>
  c.complete ? 100 : Math.min(100, (Number(CURVE_SUPPLY - c.realTokens) / Number(CURVE_SUPPLY)) * 100);

export const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export const pct = (bps: number) => `${(bps / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;

export function fmtEth(v: bigint | number, digits = 4) {
  const n = typeof v === "bigint" ? Number(formatEther(v)) : v;
  if (n === 0) return "0";
  if (Math.abs(n) < 0.0001) return fmtPrice(n);
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}

const SUB = "₀₁₂₃₄₅₆₇₈₉";
/** Petits prix lisibles : 0.000000001759 → 0.0₈1759 */
export function fmtPrice(n: number, prefix = "") {
  if (!isFinite(n) || n === 0) return `${prefix}0`;
  if (n >= 1) return `${prefix}${n.toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
  if (n >= 0.001) return `${prefix}${n.toPrecision(4)}`;
  const zeros = Math.ceil(-Math.log10(n)) - 1;
  const digits = Math.round(n * 10 ** (zeros + 4)).toString().slice(0, 4);
  return `${prefix}0.0${String(zeros).split("").map((d) => SUB[+d]).join("")}${digits}`;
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
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function ago(ts: bigint | number) {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - Number(ts)));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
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
  if (/User rejected|denied/i.test(m)) return "Transaction cancelled.";
  if (/insufficient funds/i.test(m)) return "Not enough ETH for this transaction.";
  if (/Slippage/i.test(m)) return "The price moved, try again.";
  if (/BadCharity/i.test(m)) return "Invalid or disabled charity.";
  if (/BadParams/i.test(m)) return "Invalid parameters (check the name, ticker and image).";
  return m.split("\n")[0].slice(0, 180);
}
