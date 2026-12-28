"use client";
// What the pages share in the browser: asking the server, writing numbers, talking to the wallet.

export class Told extends Error { more: Record<string, any>; status: number; constructor(m: string, status: number, more: Record<string, any>) { super(m); this.status = status; this.more = more; } }
export async function ask<T = any>(path: string, data?: unknown): Promise<T> {
  let r: Response; try { r = await fetch(path, data === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); } catch { throw new Told("The site does not answer. Check your connection.", 0, {}); }
  const j = await r.json().catch(() => ({})); if (!r.ok) { const { error, ...more } = j; throw new Told(error || "Something went wrong. Try again.", r.status, more); } return j as T;
}

/* Numbers */
export const usd = (v: number | null | undefined) => v == null || !isFinite(v) ? "–" : v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `$${(v / 1e3).toFixed(1)}K` : v >= 100 ? `$${Math.round(v).toLocaleString("en-US")}` : v >= 0.01 || v === 0 ? `$${v.toFixed(2)}` : `$${v.toPrecision(2)}`;
export const sol = (v: number | null | undefined, d = 4) => v == null || !isFinite(v) ? "–" : `${v.toLocaleString("en-US", { maximumFractionDigits: v !== 0 && Math.abs(v) < 0.01 ? 6 : d })} SOL`;
export const many = (n: number | null | undefined) => n == null || !isFinite(n) ? "–" : n >= 1e9 ? (n / 1e9).toFixed(2) + "B" : n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const pct = (v: number | null | undefined, d = 1) => v == null || !isFinite(v) ? "–" : `${v.toFixed(v !== 0 && Math.abs(v) < 0.1 ? Math.max(d, 3) : d)}%`;
export const cut = (a: string | null | undefined, n = 4) => (a ? `${a.slice(0, n)}…${a.slice(-n)}` : "");
export const plural = (n: number, one: string, more = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export function ago(t: number) { const s = Math.max(0, (Date.now() - t) / 1e3); return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : s < 86400 * 60 ? `${Math.floor(s / 86400)} d ago` : new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric" }); }
export const isAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
export const pumpUrl = (mint: string) => `https://pump.fun/coin/${mint}`;

/* The wallet: the extensions that put themselves in the page. No library, no popup of ours. */
type Injected = { publicKey?: { toString(): string } | null; isConnected?: boolean; connect(o?: unknown): Promise<any>; disconnect?(): Promise<void>; signMessage(m: Uint8Array, e?: string): Promise<any>; signTransaction(t: any): Promise<any>; signAllTransactions?(t: any[]): Promise<any[]> };
export type WalletChoice = { id: string; name: string; url: string; get: () => Injected | null };
const w = () => window as any;
export const WALLETS: WalletChoice[] = [
  { id: "phantom", name: "Phantom", url: "https://phantom.app/download", get: () => (w().phantom?.solana?.isPhantom ? w().phantom.solana : null) },
  { id: "solflare", name: "Solflare", url: "https://solflare.com/download", get: () => (w().solflare?.isSolflare ? w().solflare : null) },
  { id: "backpack", name: "Backpack", url: "https://backpack.app/download", get: () => w().backpack?.solana ?? (w().backpack?.signTransaction ? w().backpack : null) },
];
const KEY = "obsyd.wallet";
export const lastWallet = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** Links that open this page inside the wallet's own browser, on a phone. */
export const inApp = () => { const here = encodeURIComponent(location.href), ref = encodeURIComponent(location.origin); return [["Phantom", `https://phantom.app/ul/browse/${here}?ref=${ref}`], ["Solflare", `https://solflare.com/ul/v1/browse/${here}?ref=${ref}`]] as const; };

const refusedWords = (e: any) => (e?.code === 4001 || /reject|denied|cancel|declin/i.test(String(e?.message)) ? "You said no in your wallet. Nothing was signed." : String(e?.message || "The wallet did not answer."));
async function open(id: string): Promise<{ p: Injected; address: string }> {
  const c = WALLETS.find((x) => x.id === id), p = c?.get(); if (!p) throw new Told(`${c?.name ?? "This wallet"} is not installed in this browser.`, 0, {});
  try { const r = await p.connect(); const address = (r?.publicKey ?? p.publicKey)?.toString(); if (!address) throw new Error("no address"); try { localStorage.setItem(KEY, id); } catch {} return { p, address }; }
  catch (e) { throw new Told(refusedWords(e), 0, { calm: true }); }
}
const bytesOf = (r: any): Uint8Array => (r?.signature ? r.signature : r) as Uint8Array;

/** Proves the wallet is here: it signs a few words, which costs nothing. */
export async function signIn(id: string) {
  const { p, address } = await open(id), { message, token } = await ask(`/api/auth/nonce?wallet=${address}`);
  let sig: Uint8Array; try { sig = bytesOf(await p.signMessage(new TextEncoder().encode(message), "utf8")); } catch (e) { throw new Told(refusedWords(e), 0, { calm: true }); }
  const { default: bs58 } = await import("bs58");
  return ask("/api/auth/wallet", { token, signature: bs58.encode(sig) });
}
/** Has the signed-in wallet sign transactions built by the server. Gives them back, ready to send. */
export async function signTxs(wallet: string, txs: string[]): Promise<string[]> {
  const id = lastWallet() ?? WALLETS.find((x) => x.get())?.id; if (!id) throw new Told("No wallet was found in this browser.", 0, {});
  const { p, address } = await open(id);
  if (address !== wallet) throw new Told(`Your wallet app is on ${cut(address)}. Switch it to ${cut(wallet)}, the one you signed in with.`, 0, {});
  const { VersionedTransaction } = await import("@solana/web3.js"), b = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const list = txs.map((t) => VersionedTransaction.deserialize(b(t)));
  try { const out = list.length > 1 && p.signAllTransactions ? await p.signAllTransactions(list) : [await p.signTransaction(list[0]), ...(await Promise.all(list.slice(1).map((t) => p.signTransaction(t))))]; return out.map((t: any) => btoa(String.fromCharCode(...t.serialize()))); }
  catch (e) { throw new Told(refusedWords(e), 0, { calm: true }); }
}
export async function walletOff() { for (const c of WALLETS) { try { await c.get()?.disconnect?.(); } catch {} } try { localStorage.removeItem(KEY); } catch {} }

/** A picture small enough to send: at most 600 pixels wide, as a data address. */
export async function shrink(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("This file is not a picture.");
  const data = (f: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error("The picture could not be read.")); r.readAsDataURL(f); });
  if (file.type === "image/gif" && file.size < 1_500_000) return data(file);
  const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("The picture could not be read.")); i.src = URL.createObjectURL(file); });
  const side = Math.min(600, Math.min(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"); c.width = c.height = side;
  const s = Math.min(img.naturalWidth, img.naturalHeight); c.getContext("2d")!.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, side, side); URL.revokeObjectURL(img.src);
  return c.toDataURL("image/png").length < 2_000_000 ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.9);
}
