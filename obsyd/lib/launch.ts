// Launching a coin on pump.fun with create_v2. A dev coin is paired with SOL; a project is paired with
// the dev coin of whoever launches it. The server builds the transaction and tries it on Solana first;
// the wallet of the dev signs and pays. Nothing exists before that signature.
// A first buy cannot ride in the same transaction: create_v2 plus a buy is larger than the 1,232 bytes
// Solana allows without an address lookup table. It is offered right after, as a transaction of its own.
import BN from "bn.js";
import bs58 from "bs58";
import { ComputeBudgetProgram, Keypair, PublicKey, TransactionMessage, VersionedTransaction, type TransactionInstruction } from "@solana/web3.js";
import { NATIVE_MINT, TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync, getTokenMetadata } from "@solana/spl-token";
import { PUMP_SDK, bondingCurvePda, getBuyV3TokenAmountFromQuoteAmount, holderRewardsPda, CurveDepthExceededError, QuoteBondingCurveNotEligibleError, QuoteCurveAwaitingMigrationError, QuoteReservesOutOfRangeError, UnsupportedQuoteMintError } from "@pump-fun/pump-sdk";
import { env } from "./env";
import { Said, rpcWords } from "./http";
import { addCoin, coinOf, devCoinOf, devCoinOfX, saveDev, slugOf, type Coin } from "./registry";
import { seal, sign, unseal, verify, type Session } from "./session";
import { cached, conn, forget, sdk } from "./solana";
import { store } from "./store";
import { DECIMALS, SUPPLY } from "./market";

export const FEE_CHOICE = [30, 100]; // basis points a dev can choose for a project
const TEN_MIN = 6e5, LAMPORTS = 1e9;
const chain = () => cached("pump:global", 60_000, async () => { const s = sdk(); const [global, feeConfig, quoteControl] = await Promise.all([s.fetchGlobal(), s.fetchFeeConfig(), s.fetchQuoteControl().catch(() => null)]); return { global, feeConfig, quoteControl }; });

/** What pump.fun allows right now, for the form. */
export async function options() {
  try { const { global } = await chain(); return { ok: true, pairs: global.maxCurveDepth >= 1, ownFee: global.creatorFeeConfigurable && Number(global.maxConfigurableCreatorFeeBps.toString()) >= FEE_CHOICE[0], maxFeeBps: Math.min(FEE_CHOICE[1], Number(global.maxConfigurableCreatorFeeBps.toString())), holders: global.isHolderRewardEnabled }; }
  catch { return { ok: false, pairs: true, ownFee: false, maxFeeBps: FEE_CHOICE[1], holders: false }; }
}

/* The picture and the name, stored for good */
export type Meta = { uri: string; image: string | null; name: string; symbol: string; kind: "dev" | "project"; wallet: string };
const clean = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const link = (s: unknown) => { const v = clean(s, 120); if (!v) return ""; try { const u = new URL(/^https?:\/\//i.test(v) ? v : "https://" + v); return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : ""; } catch { return ""; } };

export async function storeMeta(session: Session, origin: string, input: Record<string, unknown>): Promise<{ meta: string; image: string | null }> {
  const wallet = needWallet(session), kind = input.kind === "dev" ? "dev" : "project";
  const name = clean(input.name, 32), symbol = clean(input.symbol, 13).replace(/[^a-z0-9]/gi, "");
  if (!name) throw new Said("Give it a name.", 400, { field: "name" });
  if (!symbol) throw new Said("Give it a ticker.", 400, { field: "symbol" });
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(input.image ?? ""));
  if (!m) throw new Said("Add a picture first.", 400, { field: "image" });
  const bytes = Buffer.from(m[2], "base64"); if (bytes.length > 3_000_000) throw new Said("This picture is too heavy. Keep it under 3 MB.", 400, { field: "image" });
  await who(session, kind, wallet); // refused before anything is stored
  const slug = slugOf({ wallet, x: session.x }), dev = kind === "project" ? await devCoinOf(wallet) : null;
  const text = clean(input.text, 280) || (kind === "dev" ? `The dev coin of ${session.x ? "@" + session.x.handle : wallet.slice(0, 4) + "…" + wallet.slice(-4)} on Obsyd. Every coin they launch next is paired with it.` : `Paired with $${dev?.symbol ?? "the dev coin"} on Obsyd.`);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type: m[1] }), "coin." + m[1].split("/")[1].replace("jpeg", "jpg"));
  form.append("name", name); form.append("symbol", symbol); form.append("description", text);
  form.append("twitter", kind === "dev" ? (session.x ? `https://x.com/${session.x.handle}` : "") : link(input.x)); form.append("telegram", "");
  form.append("website", kind === "dev" ? `${origin}/dev/${slug}` : link(input.web) || `${origin}/dev/${slug}`); form.append("showName", "true");
  let j: any = null;
  try { const r = await fetch("https://pump.fun/api/ipfs", { method: "POST", body: form, signal: AbortSignal.timeout(30_000) }); j = r.ok ? await r.json() : null; } catch {}
  if (!j?.metadataUri) throw new Said("pump.fun did not store the picture. Try again in a moment.", 502);
  const image = typeof j.metadata?.image === "string" ? j.metadata.image : null;
  return { meta: sign({ uri: String(j.metadataUri), image, name, symbol, kind, wallet, exp: Date.now() + 36e5 } satisfies Meta & { exp: number }), image };
}

/* Who may launch what */
function needWallet(s: Session): string { if (!s.wallet) throw new Said("Connect your wallet first.", 401, { need: "wallet" }); return s.wallet; }
async function who(session: Session, kind: "dev" | "project", wallet: string): Promise<Coin | null> {
  if (!store().durable) throw new Said("This site has no storage connected yet, so it could not keep your coin on its pages. Its owner has to connect one first.", 503, { need: "storage" });
  const mine = await devCoinOf(wallet, true);
  if (kind === "project") { if (!mine) throw new Said("Create your dev coin first: projects are paired with it.", 409, { need: "dev" }); return mine; }
  if (mine) throw new Said(`You already have a dev coin, $${mine.symbol}. It is one per dev.`, 409);
  if (env.xOn()) {
    if (!session.x) throw new Said("Connect your X account first: it is one dev coin per X account.", 401, { need: "x" });
    const other = await devCoinOfX(session.x.id, true); if (other) throw new Said(`@${session.x.handle} already has a dev coin, $${other.symbol}, launched from another wallet.`, 409);
  }
  return null;
}

export type Ticket = { k: string; mint: string; wallet: string; kind: "dev" | "project"; name: string; symbol: string; uri: string; image: string | null; quote: string | null; feeBps: number; holders: boolean; xid: string | null; last: number; exp: number };

const quoteWords = (e: unknown): string | null =>
  e instanceof CurveDepthExceededError ? "pump.fun does not accept a coin paired this deep right now."
  : e instanceof QuoteCurveAwaitingMigrationError ? "Your dev coin has just bonded and is moving to its pool. Try again in a minute."
  : e instanceof QuoteBondingCurveNotEligibleError ? "pump.fun does not accept your dev coin as a pair right now."
  : e instanceof QuoteReservesOutOfRangeError ? "Your dev coin is priced too low or too high for pump.fun to pair a coin with it right now."
  : e instanceof UnsupportedQuoteMintError ? "pump.fun does not accept your dev coin as a pair."
  : null;

/** Builds the transaction that creates the coin, tries it on Solana, and says what the wallet will pay. */
export async function prepare(session: Session, input: Record<string, unknown>) {
  const wallet = needWallet(session), meta = verify<Meta>(String(input.meta ?? ""));
  if (!meta || meta.wallet !== wallet) throw new Said("This took too long. Start again from the form.", 409, { over: true });
  const pair = await who(session, meta.kind, wallet), user = new PublicKey(wallet), mint = Keypair.generate();
  let c; try { c = await chain(); } catch (e) { throw new Said(rpcWords(e) ?? "pump.fun could not be read on Solana. Try again in a moment.", 502); }
  const { global } = c;
  let feeBps = 0, holders = false, ix: TransactionInstruction, units = 260_000;
  const base = { mint: mint.publicKey, name: meta.name, symbol: meta.symbol, uri: meta.uri, creator: user, user, mayhemMode: false };
  if (meta.kind === "dev") ix = await PUMP_SDK.createV2Instruction(base);
  else {
    if (global.maxCurveDepth < 1) throw new Said("pump.fun has switched off coins paired with coins for now. Try again later.", 503);
    const max = Number(global.maxConfigurableCreatorFeeBps.toString());
    if (global.creatorFeeConfigurable && input.feeBps != null) feeBps = Math.round(Math.max(FEE_CHOICE[0], Math.min(FEE_CHOICE[1], max, Number(input.feeBps) || FEE_CHOICE[1])));
    holders = !!input.holders && global.isHolderRewardEnabled;
    let q; try { q = await sdk().resolveQuoteMint(new PublicKey(pair!.mint)); } catch (e) { throw new Said(quoteWords(e) ?? rpcWords(e) ?? "Your dev coin could not be read on Solana. Try again in a moment.", 502); }
    ix = await PUMP_SDK.createV2Instruction({ ...base, quoteMint: q.mint, quoteTokenProgram: q.quoteTokenProgram, pumpQuote: q.pumpQuote?.accounts, ...(feeBps ? { creatorFeeBps: new BN(feeBps) } : {}), ...(holders ? { holderReward: true } : {}) });
    units = 340_000;
  }
  const built = await build(user, [ix], units), sim = await tryOut(built.tx, wallet);
  built.tx.sign([mint]); built.b64 = Buffer.from(built.tx.serialize()).toString("base64"); // the coin's own address signs first; the wallet signs next
  if (sim.err) throw new Said(simWords(sim.err, sim.logs, built.before / LAMPORTS), 400, { logs: sim.logs.slice(-6) });
  const spent = Math.max(0, built.before - (sim.after ?? built.before)) / LAMPORTS, cost = { make: spent, fee: built.fee, total: spent + built.fee };
  if (built.before / LAMPORTS < cost.total) throw new Said(`This wallet holds ${(built.before / LAMPORTS).toFixed(4)} SOL and the launch costs ${cost.total.toFixed(4)} SOL.`, 400);
  const ticket: Ticket = { k: bs58.encode(mint.secretKey), mint: mint.publicKey.toBase58(), wallet, kind: meta.kind, name: meta.name, symbol: meta.symbol, uri: meta.uri, image: meta.image, quote: pair?.mint ?? null, feeBps, holders, xid: session.x?.id ?? null, last: built.last, exp: Date.now() + TEN_MIN };
  return { ticket: seal(ticket), tx: built.b64, mint: ticket.mint, kind: meta.kind, name: meta.name, symbol: meta.symbol, image: meta.image, pair: pair ? { symbol: pair.symbol, mint: pair.mint } : null, feeBps, holders, cost };
}

/** One transaction paid by `user`, with its compute budget, and what the network will charge for it. */
async function build(user: PublicKey, ixs: TransactionInstruction[], units: number, signers = 2) {
  const price = env.priorityFee(), all = [ComputeBudgetProgram.setComputeUnitLimit({ units }), ...(price ? [ComputeBudgetProgram.setComputeUnitPrice({ microLamports: price })] : []), ...ixs];
  try {
    const [bh, before] = await Promise.all([conn().getLatestBlockhash("confirmed"), conn().getBalance(user)]);
    const tx = new VersionedTransaction(new TransactionMessage({ payerKey: user, recentBlockhash: bh.blockhash, instructions: all }).compileToV0Message()), raw = tx.serialize();
    if (raw.length > 1232) throw new RangeError("too large");
    return { tx, b64: Buffer.from(raw).toString("base64"), last: bh.lastValidBlockHeight, before, fee: (signers * 5000 + Math.ceil(units * price / 1e6)) / LAMPORTS };
  } catch (e) { if (e instanceof RangeError || /too large|overruns/i.test(String((e as Error).message))) throw new Said("This does not fit in one Solana transaction."); throw new Said(rpcWords(e) ?? "Solana could not be reached. Try again in a moment.", 502); }
}
async function tryOut(tx: VersionedTransaction, wallet: string) {
  try { const r = await conn().simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed", accounts: { encoding: "base64", addresses: [wallet] } }); return { err: r.value.err, logs: r.value.logs ?? [], after: r.value.accounts?.[0]?.lamports ?? null }; }
  catch (e) { throw new Said(rpcWords(e) ?? "Solana could not try it first. Try again in a moment.", 502); }
}

/** A first buy of a coin by the dev who has just created it, as a transaction of its own: in SOL for a dev coin, in the dev coin for a project. */
export async function firstBuy(session: Session, input: Record<string, unknown>) {
  const wallet = needWallet(session), coin = await coinOf(String(input.mint ?? ""));
  if (!coin || coin.creator !== wallet) throw new Said("This is not one of your coins.", 403);
  const amount = Number(input.amount); if (!(amount > 0) || amount > 1e12) throw new Said("This amount cannot be read.", 400);
  const user = new PublicKey(wallet), mint = new PublicKey(coin.mint), program = new PublicKey(coin.program);
  try {
    const [{ global, feeConfig }, st] = await Promise.all([chain(), sdk().fetchBuyState(mint, user, program)]);
    if (st.bondingCurve.complete) throw new Said("Its curve is full: it trades in its pool now. Buy it on pump.fun.");
    const sol = !coin.quote, quoteAmount = new BN(Math.round(amount * (sol ? LAMPORTS : 10 ** DECIMALS)).toString());
    if (!sol) { const held = await conn().getTokenAccountBalance(getAssociatedTokenAddressSync(new PublicKey(coin.quote!), user, true, st.quoteTokenProgram)).then((r) => Number(r.value.amount), () => 0); if (held < Number(quoteAmount.toString())) throw new Said(`This buy is paid in your dev coin, and this wallet holds ${(held / 10 ** DECIMALS).toLocaleString("en-US", { maximumFractionDigits: 0 })} of it.`); }
    const out = getBuyV3TokenAmountFromQuoteAmount({ global, feeConfig, mintSupply: st.bondingCurve.tokenTotalSupply, bondingCurve: st.bondingCurve, amount: quoteAmount, curveBaseTokenBalance: st.curveBaseTokenBalance, quoteTransferFee: st.quoteTransferFee });
    if (out.isZero()) throw new Said("This amount is too small to buy anything.");
    const ixs = await PUMP_SDK.buyExactQuoteInV3Instructions({ bondingCurve: st.bondingCurve, associatedUserAccountInfo: st.associatedUserAccountInfo, mint, user, amount: out, quoteAmount, slippage: 3, tokenProgram: program, quoteTokenProgram: st.quoteTokenProgram });
    const built = await build(user, ixs, sol ? 220_000 : 360_000, 1), sim = await tryOut(built.tx, wallet);
    if (sim.err) throw new Said(simWords(sim.err, sim.logs, built.before / LAMPORTS).replace(/the launch/g, "this buy"), 400, { logs: sim.logs.slice(-6) });
    const coins = Number(out.toString()) / 10 ** DECIMALS;
    return { tx: built.b64, coins, share: coins / SUPPLY * 100, paid: amount, unit: sol ? "SOL" : null, total: sol ? Math.max(0, built.before - (sim.after ?? built.before)) / LAMPORTS + built.fee : built.fee };
  } catch (e) { if (e instanceof Said) throw e; console.error("[obsyd] buy", e); throw new Said(rpcWords(e) ?? "This buy could not be prepared. Try again in a moment.", 502); }
}

function simWords(err: unknown, logs: string[], balance: number): string {
  const text = logs.join("\n"), s = JSON.stringify(err);
  if (/insufficient lamports|insufficient funds for rent|InsufficientFundsForRent/i.test(text + s) || /AccountNotFound/.test(s)) return `This wallet does not hold enough SOL for the launch (it holds ${balance.toFixed(4)} SOL).`;
  if (/insufficient funds/i.test(text)) return "This wallet does not hold enough of the coin the first buy is paid in.";
  const named = /Error Code: (\w+)\. Error Number: (\d+)\. Error Message: ([^\n]+)/.exec(text);
  if (named) return `pump.fun refused the launch: ${named[3].replace(/\.$/, "")} (${named[2]}).`;
  if (/BlockhashNotFound/.test(s)) return "Solana was too slow to answer. Try again.";
  return "Solana refused the launch when it was tried. Nothing was sent, nothing was paid.";
}

const b64 = (s: unknown) => { try { return VersionedTransaction.deserialize(Buffer.from(String(s), "base64")); } catch { throw new Said("The signed transaction could not be read."); } };
const openTicket = (session: Session, token: unknown): Ticket => { const t = unseal<Ticket>(String(token ?? "")); if (!t) throw new Said("This took too long. Nothing was sent, nothing was paid. Start again.", 409, { over: true }); if (t.wallet !== session.wallet) throw new Said("This launch belongs to another wallet.", 403); return t; };

/** Adds the signature of the coin's own address to what the wallet signed, and gives it to Solana. */
export async function send(session: Session, input: Record<string, unknown>) {
  const t = openTicket(session, input.ticket), tx = b64(input.tx), keys = tx.message.staticAccountKeys.map((k) => k.toBase58());
  if (keys[0] !== t.wallet || !keys.includes(t.mint)) throw new Said("This is not the transaction of this launch.");
  if (tx.signatures[0].every((b) => b === 0)) throw new Said("The wallet did not sign it.");
  tx.sign([Keypair.fromSecretKey(bs58.decode(t.k))]);
  let sig: string;
  try { sig = await conn().sendRawTransaction(tx.serialize(), { skipPreflight: false, preflightCommitment: "confirmed", maxRetries: 5 }); }
  catch (e) {
    const logs: string[] = (e as { logs?: string[] }).logs ?? [], m = String((e as Error).message);
    if (/Blockhash not found|block height exceeded/i.test(m)) throw new Said("It was signed too late for Solana. Nothing was launched, nothing was paid. Sign once more.", 409, { again: true, over: true });
    if (/already been processed/i.test(m)) return { pending: true, sig: bs58.encode(tx.signatures[0]) };
    if (logs.length || /custom program error|insufficient/i.test(m)) throw new Said(simWords(m, logs, 0).replace(" (it holds 0.0000 SOL)", ""), 400);
    throw new Said(rpcWords(e) ?? "Solana did not take it. Nothing was launched, nothing was paid. Try again.", 502, { again: true });
  }
  for (let i = 0; i < 22; i++) { await new Promise((r) => setTimeout(r, 1600)); const s = await state(session, t, sig).catch(() => null); if (s && !s.pending) return s; }
  return { pending: true, sig };
}

/** How a launch ended, for whoever is still waiting. */
export async function status(session: Session, input: Record<string, unknown>) { const t = openTicketLate(session, input.ticket); return state(session, t, String(input.sig ?? "")); }
// the ticket may be a few minutes past its time while Solana is still deciding
const openTicketLate = (session: Session, token: unknown): Ticket => { const t = unseal<Ticket>(String(token ?? ""), 36e5); if (!t) throw new Said("This launch is no longer known here. Look at your wallet.", 409); if (t.wallet !== session.wallet) throw new Said("This launch belongs to another wallet.", 403); return t; };

async function state(session: Session, t: Ticket, sig: string) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig)) throw new Said("This signature cannot be read.");
  const { value } = await conn().getSignatureStatuses([sig], { searchTransactionHistory: true }), s = value[0];
  if (s?.err) return { pending: false, failed: true, sig, error: "Solana refused it at the last moment. Nothing was launched, only the network fee was paid." };
  if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) { const coin = await finalize(session, t, sig); return { pending: false, sig, mint: t.mint, coin }; }
  if (!s && (await conn().getBlockHeight("confirmed")) > t.last + 20) return { pending: false, failed: true, late: true, sig, error: "Solana did not take it in time. Nothing was launched, nothing was paid. Sign once more." };
  return { pending: true, sig };
}

/** The coin exists on Solana, created by this wallet: it joins the registry. */
async function finalize(session: Session, t: Ticket, sig: string): Promise<Coin> {
  const known = await coinOf(t.mint); if (known) return known;
  const info = await conn().getAccountInfo(bondingCurvePda(t.mint)), curve = info ? PUMP_SDK.decodeBondingCurveNullable(info) : null;
  if (!curve) throw new Said("The transaction went through but the coin is not readable yet. It will show up by itself.", 502);
  const by = curve.creator.toBase58(); if (by !== t.wallet && by !== holderRewardsPda(new PublicKey(t.mint)).toBase58()) throw new Said("This coin was created by another wallet.", 403);
  // what it is paired with is read from Solana, not from what was asked
  const quote = curve.quoteMint.equals(PublicKey.default) || curve.quoteMint.equals(NATIVE_MINT) ? null : curve.quoteMint.toBase58();
  if (quote !== t.quote) throw new Said("This coin is not paired the way this launch said. It was not added here.", 409);
  const coin: Coin = { mint: t.mint, kind: t.kind, name: t.name, symbol: t.symbol, image: t.image, uri: t.uri, creator: t.wallet, quote, program: TOKEN_2022_PROGRAM_ID.toBase58(), feeBps: Number(curve.creatorFeeBps.toString()), holders: curve.isHolderReward, xid: t.xid, linked: false, sig, t: Date.now() };
  await addCoin(coin); await saveDev(t.wallet, session.x && session.x.id === t.xid ? session.x : undefined); forget("live:");
  return coin;
}

/** A coin made somewhere else, linked here by the wallet that created it. The chain says who created it and what it is paired with. */
export async function linkCoin(session: Session, mintText: unknown): Promise<Coin> {
  const wallet = needWallet(session); let mint: PublicKey; try { mint = new PublicKey(String(mintText).trim()); } catch { throw new Said("This is not the address of a coin."); }
  const m = mint.toBase58(), known = await coinOf(m); if (known) { if (known.creator === wallet) return known; throw new Said("This coin already belongs to another dev here."); }
  const [curveInfo, mintInfo] = await conn().getMultipleAccountsInfo([bondingCurvePda(mint), mint]).catch((e) => { throw new Said(rpcWords(e) ?? "Solana could not be read. Try again in a moment.", 502); });
  const curve = curveInfo ? PUMP_SDK.decodeBondingCurveNullable(curveInfo) : null;
  if (!curve || !mintInfo) throw new Said("This is not a pump.fun coin.");
  if (curve.creator.toBase58() !== wallet) throw new Said(curve.isHolderReward ? "The fees of this coin go to its holders, so Solana no longer says who created it. It cannot be linked." : "This coin was created by another wallet. Sign in with the wallet that created it.", 403);
  const sol = curve.quoteMint.equals(PublicKey.default) || curve.quoteMint.equals(NATIVE_MINT), quote = sol ? null : curve.quoteMint.toBase58();
  const mine = await devCoinOf(wallet, true); let kind: "dev" | "project";
  if (!mine) { if (!sol) throw new Said("Your dev coin comes first, and a dev coin is paired with SOL. This one is paired with another coin."); await who(session, "dev", wallet); kind = "dev"; }
  else if (quote === mine.mint) { await who(session, "project", wallet); kind = "project"; }
  else throw new Said(sol ? `This coin is paired with SOL, not with your dev coin $${mine.symbol}. Only coins paired with it are its projects.` : `This coin is not paired with your dev coin $${mine.symbol}.`);
  let name = m.slice(0, 4) + "…" + m.slice(-4), symbol = "COIN", uri = "", image: string | null = null;
  const t22 = mintInfo.owner.equals(TOKEN_2022_PROGRAM_ID);
  if (t22) { const md = await getTokenMetadata(conn(), mint, "confirmed", TOKEN_2022_PROGRAM_ID).catch(() => null); if (md) { name = clean(md.name, 32) || name; symbol = clean(md.symbol, 13) || symbol; uri = md.uri; } }
  if (/^https:\/\//.test(uri)) { try { const j = await (await fetch(uri, { signal: AbortSignal.timeout(6000) })).json(); if (typeof j.image === "string" && /^https:\/\//.test(j.image)) image = j.image; if (!t22) { name = clean(j.name, 32) || name; symbol = clean(j.symbol, 13) || symbol; } } catch {} }
  const coin: Coin = { mint: m, kind, name, symbol, image, uri, creator: wallet, quote, program: mintInfo.owner.toBase58(), feeBps: Number(curve.creatorFeeBps.toString()), holders: false, xid: kind === "dev" ? session.x?.id ?? null : null, linked: true, sig: null, t: Date.now() };
  await addCoin(coin); await saveDev(wallet, session.x ?? undefined); forget("live:");
  return coin;
}
