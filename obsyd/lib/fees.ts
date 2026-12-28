// Creator fees: what is waiting for a dev, coin by coin, and the transactions that claim it.
import { ComputeBudgetProgram, PublicKey, TransactionMessage, VersionedTransaction, type TransactionInstruction } from "@solana/web3.js";
import { NATIVE_MINT, TOKEN_2022_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { PUMP_SDK } from "@pump-fun/pump-sdk";
import { env } from "./env";
import { Said, rpcWords } from "./http";
import { liveOf } from "./market";
import { coinsBy, type Coin } from "./registry";
import { cached, conn, sdk, solPrice } from "./solana";

const num = (b: { toString(): string }) => Number(b.toString());
/** The coins a dev's fees can be paid in besides SOL: the coins their projects are paired with. */
const quotesOf = (coins: Coin[]) => [...new Set(coins.map((c) => c.quote).filter((q): q is string => !!q))];

export async function feesOf(wallet: string) {
  const coins = await coinsBy(wallet), creator = new PublicKey(wallet), quotes = quotesOf(coins);
  const [live, vaults, usd] = await Promise.all([
    liveOf([...coins.map((c) => c.mint), ...quotes]),
    cached("vault:" + wallet + ":" + quotes.join(","), 15_000, () => sdk().getCreatorVaultQuoteBalances(creator, quotes.map((q) => new PublicKey(q)))),
    solPrice(),
  ]);
  const bySymbol = new Map(coins.map((c) => [c.mint, c.symbol]));
  const waiting = vaults.map((v) => {
    const mint = v.mint.toBase58(), sol = v.mint.equals(NATIVE_MINT), amount = num(v.total) / (sol ? 1e9 : 1e6), p = sol ? 1 : live.get(mint)?.priceSol ?? null;
    return { mint: sol ? null : mint, symbol: sol ? "SOL" : bySymbol.get(mint) ?? (mint === "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" ? "USDC" : mint.slice(0, 4)), amount, sol: p == null ? null : amount * p };
  }).filter((w) => w.amount > 0);
  const perCoin = coins.map((c) => {
    const l = live.get(c.mint), unit = c.quote ? live.get(c.quote)?.priceSol ?? null : 1, rate = c.holders ? null : l?.feeBps ? l.feeBps / 100 : null;
    return { mint: c.mint, name: c.name, symbol: c.symbol, image: c.image, kind: c.kind, holders: c.holders, paidIn: c.quote ? bySymbol.get(c.quote) ?? "the dev coin" : "SOL", rate, onCurve: l?.unswept ?? 0, onCurveSol: unit == null || !l ? null : l.unswept * unit, mcapSol: l?.mcapSol ?? null, bonded: !!l?.bonded };
  });
  const swept = waiting.reduce((s, w) => s + (w.sol ?? 0), 0), onCurve = perCoin.filter((c) => !c.holders).reduce((s, c) => s + (c.onCurveSol ?? 0), 0);
  return { wallet, sol: usd, waiting, coins: perCoin, total: swept + onCurve, claimable: swept + onCurve > 0 || waiting.length > 0 };
}

/** The transactions that pay a dev everything that is waiting: fees left on each curve are swept first, then the vaults are collected. */
export async function claimTxs(wallet: string): Promise<{ txs: string[]; last: number }> {
  const coins = (await coinsBy(wallet, true)).filter((c) => !c.holders), creator = new PublicKey(wallet), quotes = quotesOf(coins);
  if (!coins.length) throw new Said("There is no coin of yours here to claim fees from.");
  const live = await liveOf(coins.map((c) => c.mint)), groups: TransactionInstruction[][] = [];
  try {
    for (const c of coins) {
      if (!((live.get(c.mint)?.unswept ?? 0) > 0)) continue;
      const quoteMint = c.quote ? new PublicKey(c.quote) : NATIVE_MINT;
      groups.push([await PUMP_SDK.sweepCreatorFeeInstruction({ payer: creator, mint: new PublicKey(c.mint), creator, quoteMint, quoteTokenProgram: c.quote ? await programOf(c.quote) : undefined })]);
    }
    const collect = await sdk().collectCoinCreatorFeeAllQuotesInstructions(creator, creator, quotes.map((q) => new PublicKey(q)));
    // one group per coin the fees are paid in, so that none is cut in two
    let cur: TransactionInstruction[] = [];
    for (const ix of collect) { cur.push(ix); if (cur.length >= 3) { groups.push(cur); cur = []; } }
    if (cur.length) groups.push(cur);
  } catch (e) { throw new Said(rpcWords(e) ?? "The claim could not be prepared. Try again in a moment.", 502); }
  if (!groups.length) throw new Said("Nothing is waiting to be claimed.");
  const bh = await conn().getLatestBlockhash("confirmed"), price = env.priorityFee(), head = () => [ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }), ...(price ? [ComputeBudgetProgram.setComputeUnitPrice({ microLamports: price })] : [])];
  const build = (ixs: TransactionInstruction[]) => new VersionedTransaction(new TransactionMessage({ payerKey: creator, recentBlockhash: bh.blockhash, instructions: [...head(), ...ixs] }).compileToV0Message());
  const fits = (ixs: TransactionInstruction[]) => { try { return build(ixs).serialize().length <= 1232; } catch { return false; } };
  const packs: TransactionInstruction[][] = []; let pack: TransactionInstruction[] = [];
  for (const g of groups) { if (pack.length && !fits([...pack, ...g])) { packs.push(pack); pack = []; } pack.push(...g); }
  if (pack.length) packs.push(pack);
  if (packs.length > 8) throw new Said("There are too many coins to claim in one go. Claim on pump.fun for now.");
  const txs = packs.map(build);
  const sim = await conn().simulateTransaction(txs[0], { sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed" }).catch(() => null);
  if (sim?.value.err) { const named = /Error Message: ([^\n]+)/.exec((sim.value.logs ?? []).join("\n")); throw new Said(named ? `pump.fun refused the claim: ${named[1].replace(/\.$/, "")}.` : "Solana refused the claim when it was tried. Nothing was sent.", 400, { logs: (sim.value.logs ?? []).slice(-6) }); }
  return { txs: txs.map((t) => Buffer.from(t.serialize()).toString("base64")), last: bh.lastValidBlockHeight };
}
const programOf = (mint: string) => cached("prog:" + mint, 36e5, () => sdk().fetchQuoteTokenProgram(new PublicKey(mint)));

/** Gives Solana transactions the wallet signed, one after the other, and waits for each. */
export async function relay(wallet: string, signed: unknown): Promise<{ sigs: string[]; pending: boolean }> {
  if (!Array.isArray(signed) || !signed.length || signed.length > 8) throw new Said("Nothing to send.");
  const sigs: string[] = []; let pending = false;
  for (const s of signed) {
    let tx: VersionedTransaction; try { tx = VersionedTransaction.deserialize(Buffer.from(String(s), "base64")); } catch { throw new Said("A signed transaction could not be read."); }
    if (tx.message.staticAccountKeys[0].toBase58() !== wallet) throw new Said("This transaction is paid by another wallet.", 403);
    let sig: string; try { sig = await conn().sendRawTransaction(tx.serialize(), { preflightCommitment: "confirmed", maxRetries: 5 }); } catch (e) { const named = /Error Message: ([^\n]+)/.exec(((e as { logs?: string[] }).logs ?? []).join("\n")); throw new Said(named ? `pump.fun refused it: ${named[1].replace(/\.$/, "")}.` : rpcWords(e) ?? "Solana did not take it. Nothing was paid. Try again.", 400, { sigs }); }
    sigs.push(sig); let ok = false;
    for (let i = 0; i < 18 && !ok; i++) { await new Promise((r) => setTimeout(r, 1500)); const st = (await conn().getSignatureStatuses([sig]).catch(() => null))?.value[0]; if (st?.err) throw new Said("Solana refused it at the last moment. Only the network fee was paid.", 400, { sigs }); ok = st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized"; }
    if (!ok) { pending = true; break; }
  }
  return { sigs, pending };
}

/** What wallets hold: their SOL, and how much of each of these coins. */
export async function holdings(wallets: string[], coins: Pick<Coin, "mint" | "program">[]) {
  const owners = wallets.map((w) => new PublicKey(w)), keys: PublicKey[] = [...owners];
  for (const o of owners) for (const c of coins) keys.push(getAssociatedTokenAddressSync(new PublicKey(c.mint), o, true, c.program ? new PublicKey(c.program) : TOKEN_2022_PROGRAM_ID));
  const infos: (Awaited<ReturnType<ReturnType<typeof conn>["getMultipleAccountsInfo"]>>[number])[] = [];
  for (let i = 0; i < keys.length; i += 100) infos.push(...(await conn().getMultipleAccountsInfo(keys.slice(i, i + 100))));
  return wallets.map((address, w) => ({
    address, sol: (infos[w]?.lamports ?? 0) / 1e9,
    coins: coins.map((c, k) => { const a = infos[owners.length + w * coins.length + k]; return { mint: c.mint, amount: a && a.data.length >= 72 ? Number(a.data.readBigUInt64LE(64)) / 1e6 : 0 }; }).filter((h) => h.amount > 0),
  }));
}
