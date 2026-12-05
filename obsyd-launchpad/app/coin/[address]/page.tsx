"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatEther, isAddress, parseEther } from "viem";
import { useAccount, useBalance, usePublicClient, useReadContract, useReadContracts, useWriteContract } from "wagmi";
import { Avatar, Socials } from "@/components/CoinCard";
import { ConnectButton, WalletDot } from "@/components/Header";
import { CharityLogo } from "@/components/CharityCard";
import { charityMeta } from "@/lib/charities";
import { launchpadAbi, tokenAbi } from "@/lib/abi";
import { LAUNCHPAD, explorer, robinhood } from "@/lib/config";
import { holdersFrom, useCharities, useDonationWallet, useEthUsd, useTrades } from "@/lib/hooks";
import type { Coin, Meta } from "@/lib/utils";
import { ZERO, charityStatus, fmtPrice, ago, errMsg, fmtEth, fmtTokens, fmtUsd, mcapEth, pct, priceEth, progress, short } from "@/lib/utils";

const PriceChart = dynamic(() => import("@/components/PriceChart"), { ssr: false });
const SLIPPAGE_BPS = 500n;

export default function CoinPage() {
  const params = useParams<{ address: string }>();
  const token = (isAddress(params.address) ? params.address : undefined) as `0x${string}` | undefined;
  const ethUsd = useEthUsd();
  const { charities } = useCharities();
  const dw = useDonationWallet();
  const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState<"trades" | "holders">("trades");
  const [copied, setCopied] = useState(false);

  const coinQ = useReadContract({
    address: LAUNCHPAD || undefined,
    abi: launchpadAbi,
    functionName: "getCoin",
    args: token ? [token] : undefined,
    query: { enabled: !!LAUNCHPAD && !!token, refetchInterval: 6_000 },
  });
  const pair = coinQ.data as unknown as [Coin, Meta] | undefined;
  const coin = pair?.[0];
  const meta = pair?.[1];

  const names = useReadContracts({
    contracts: [
      { address: token, abi: tokenAbi, functionName: "name" },
      { address: token, abi: tokenAbi, functionName: "symbol" },
    ],
    query: { enabled: !!token },
  });
  const name = (names.data?.[0]?.result as string) || "";
  const symbol = (names.data?.[1]?.result as string) || "";

  const { trades, loading } = useTrades(token, refresh);
  const holders = useMemo(() => holdersFrom(trades), [trades]);
  const startPrice = useMemo(() => {
    if (!trades.length) return coin ? priceEth(coin) : 0;
    const t = trades[trades.length - 1];
    const k = Number(t.virtualEth) * Number(t.virtualTokens);
    const ve = t.isBuy ? Number(t.virtualEth) - Number(t.ethAmount) : Number(t.virtualEth) + Number(t.ethAmount);
    return ve / (k / ve);
  }, [trades, coin]);

  if (!token) return <div className="wrap empty">Invalid address.</div>;
  if (!LAUNCHPAD) return <div className="wrap empty">Contract not configured.</div>;
  if (coinQ.isLoading) return <div className="wrap empty">Loading…</div>;
  if (!coin || coin.creator === ZERO) return <div className="wrap empty">This coin doesn&apos;t exist on Obsyd.</div>;

  const charity = charities[coin.charityId];
  const p = progress(coin);
  const mcap = mcapEth(coin);
  const price = priceEth(coin);
  const usdE = (eth: number) => (ethUsd ? fmtUsd(eth * ethUsd) : `${fmtEth(eth)} ETH`);
  const usdB = (v: bigint) => usdE(Number(formatEther(v)));
  const change = startPrice ? ((price - startPrice) / startPrice) * 100 : 0;
  const done = () => { setRefresh((x) => x + 1); coinQ.refetch(); };
  const shareText = encodeURIComponent(
    `Found $${symbol} on Obsyd: every trade funds ${charity?.name || "a charity"} ♥\n`
  );
  const shareUrl = typeof window !== "undefined" ? encodeURIComponent(window.location.href) : "";

  return (
    <div className="wrap" style={{ paddingTop: "2.5rem" }}>
      <Link href="/" className="back">← All coins</Link>

      <div className="trader-head" style={{ marginBottom: 0 }}>
        <div style={{ display: "flex", gap: 18, alignItems: "center", minWidth: 0 }}>
          <Avatar src={meta?.image} name={name} size="lg" />
          <div style={{ minWidth: 0 }}>
            <h1>
              {name || "…"} <span className="muted" style={{ fontSize: "1rem", fontFamily: "var(--sans)", fontWeight: 400 }}>${symbol}</span>
            </h1>
            <div className="chips" style={{ marginTop: 10 }}>
              <span className="chip">♥ {charity?.name || "Charity"}</span>
              <span className="chip gray">{pct(coin.feeBps)} fee</span>
              <button className="chip gray" style={{ cursor: "pointer" }}
                onClick={() => { navigator.clipboard.writeText(token); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                {copied ? "Copied ✓" : `CA ${short(token)} ⧉`}
              </button>
              <a className="chip gray" href={explorer(`token/${token}`)} target="_blank" rel="noreferrer">Blockscout ↗</a>
              <a className="chip gray" href={`https://x.com/intent/post?text=${shareText}&url=${shareUrl}`} target="_blank" rel="noreferrer">Share on 𝕏</a>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 28, flexWrap: "wrap" }}>
          <div>
            <div className="label">Price</div>
            <div className="stat-v" style={{ marginTop: 2 }}>
              {ethUsd ? fmtPrice(price * ethUsd, "$") : `${fmtPrice(price)} ETH`}{" "}
              <span className={change >= 0 ? "lime" : "red"} style={{ fontSize: 13 }}>{change >= 0 ? "+" : ""}{change.toFixed(1)}%</span>
            </div>
          </div>
          <div>
            <div className="label">Market cap</div>
            <div className="stat-v" style={{ marginTop: 2 }}>{usdE(mcap)}</div>
          </div>
          <div>
            <div className="label">Donated</div>
            <div className="stat-v up" style={{ marginTop: 2 }}>{usdB(coin.donated)}</div>
          </div>
        </div>
      </div>

      <p className="notice" style={{ margin: "1.25rem 0 1.5rem" }}>
        Every trade on this coin pays a {pct(coin.feeBps)} fee. {pct((coin.feeBps * coin.charityShare) / 10_000)} goes straight to{" "}
        <b style={{ color: "var(--text)" }}>{charity?.name || "the charity"}</b>
        {coin.platformShare > 0 ? `, ${pct((coin.feeBps * coin.platformShare) / 10_000)} to the platform` : ""} and{" "}
        {pct((coin.feeBps * (10_000 - coin.charityShare - coin.platformShare)) / 10_000)} to the creator.
        {!coin.migrated && " The price follows a bonding curve: it goes up as people buy and down as they sell."}
      </p>

      <div className="coin-layout">
        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
          <div className="panel" style={{ padding: 12 }}>
            <div className="row" style={{ padding: "4px 8px 10px" }}>
              <span className="label">Price {ethUsd ? "(USD)" : "(ETH)"} · 1m candles</span>
              <span className="dim mono" style={{ fontSize: 12 }}>Vol. {fmtEth(coin.volume, 3)} ETH · {coin.trades} trades</span>
            </div>
            <PriceChart trades={trades} ethUsd={ethUsd} startPrice={startPrice} />
          </div>

          <div className="panel">
            <div className="ptabs">
              <button className={tab === "trades" ? "on" : ""} onClick={() => setTab("trades")}>Trades ({trades.length})</button>
              <button className={tab === "holders" ? "on" : ""} onClick={() => setTab("holders")}>Holders ({holders.length})</button>
            </div>
            {loading ? (
              <div className="empty" style={{ padding: 30 }}>Loading…</div>
            ) : tab === "trades" ? (
              trades.length === 0 ? (
                <div className="empty" style={{ padding: 30 }}>No trades yet.</div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="trades">
                    <thead>
                      <tr><th>Wallet</th><th>Type</th><th>ETH</th><th>{symbol || "Tokens"}</th><th>Donation</th><th>When</th></tr>
                    </thead>
                    <tbody>
                      {trades.slice(0, 100).map((t) => (
                        <tr key={t.key}>
                          <td>
                            <Link href={`/profile/${t.trader}`} style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                              <WalletDot address={t.trader} size={16} />{short(t.trader)}
                              {t.trader.toLowerCase() === coin.creator.toLowerCase() && <span className="chip" style={{ padding: "1px 6px", fontSize: 10 }}>DEV</span>}
                            </Link>
                          </td>
                          <td className={t.isBuy ? "lime" : "red"}>{t.isBuy ? "Buy" : "Sell"}</td>
                          <td>{fmtEth(t.ethAmount, 5)}</td>
                          <td>{fmtTokens(t.tokenAmount)}</td>
                          <td className="lime">{fmtEth((t.fee * BigInt(coin.charityShare)) / 10_000n, 6)}</td>
                          <td><a href={explorer(`tx/${t.hash}`)} target="_blank" rel="noreferrer" className="muted">{ago(t.timestamp)} ↗</a></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="pad" style={{ paddingTop: 10 }}>
                <p className="help" style={{ marginBottom: 8 }}>Share of the total supply (1 billion tokens) held by each wallet.</p>
                {coin.migrated && <div className="notice" style={{ marginBottom: 10 }}>This coin is on Uniswap: this list shows holders at the time of migration.</div>}
                <div className="kv">
                  <span>Bonding curve (unsold)</span>
                  <span>{((Number(coin.realTokens) / 1e27) * 100).toFixed(2)}%</span>
                </div>
                {holders.slice(0, 30).map((h, i) => (
                  <div key={h.address} className="kv" style={{ alignItems: "center" }}>
                    <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
                      <span className="dim mono" style={{ width: 22 }}>{i + 1}.</span>
                      <WalletDot address={h.address} size={18} />
                      <Link href={`/profile/${h.address}`} className="mono">{short(h.address)}</Link>
                      {h.address === coin.creator.toLowerCase() && <span className="chip" style={{ padding: "1px 6px", fontSize: 10 }}>DEV</span>}
                    </span>
                    <span>{((Number(h.amount) / 1e27) * 100).toFixed(2)}%</span>
                  </div>
                ))}
                {holders.length === 0 && <div className="empty" style={{ padding: 20 }}>No holders.</div>}
              </div>
            )}
          </div>
        </div>

        <aside style={{ display: "grid", gap: 16 }}>
          {coin.migrated ? (
            <div className="panel pad">
              <div className="notice ok" style={{ marginBottom: 14 }}>Bonding curve complete: liquidity is on Uniswap (LP burned).</div>
              <a className="btn primary big full" href={`https://app.uniswap.org/swap?chain=robinhood&inputCurrency=ETH&outputCurrency=${token}`} target="_blank" rel="noreferrer">
                Trade on Uniswap ↗
              </a>
            </div>
          ) : coin.complete ? (
            <MigrateBox token={token} onDone={done} />
          ) : (
            <TradeBox token={token} symbol={symbol} coin={coin} onDone={done} />
          )}

          <div className="panel pad">
            <div className="row" style={{ marginBottom: 10 }}>
              <span className="label">Bonding curve</span>
              <span className="mono lime" style={{ fontSize: 13 }}>{p.toFixed(2)}%</span>
            </div>
            <div className="bar" style={{ height: 10 }}><div style={{ width: `${p}%` }} /></div>
            <p className="dim" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>
              At 100% (~4.25 ETH), liquidity moves to Uniswap and the LP tokens are burned.
              {!coin.migrated && " Until then, the token can only be bought and sold here."}
            </p>
            <div className="kv"><span>ETH in the curve</span><span>{fmtEth(coin.realEth)} ETH</span></div>
          </div>

          <div className="panel pad">
            <span className="label">Fee split ({pct(coin.feeBps)})</span>
            <div className="split3" style={{ margin: "12px 0" }}>
              <div style={{ flex: coin.charityShare, background: "var(--lime)" }} />
              {coin.platformShare > 0 && <div style={{ flex: coin.platformShare, background: "#555" }} />}
              <div style={{ flex: 10_000 - coin.charityShare - coin.platformShare, background: "var(--pink)" }} />
            </div>
            <div className="kv"><span>♥ Charity</span><span className="lime">{pct((coin.feeBps * coin.charityShare) / 10_000)}</span></div>
            {coin.platformShare > 0 && <div className="kv"><span>Platform</span><span>{pct((coin.feeBps * coin.platformShare) / 10_000)}</span></div>}
            <div className="kv"><span>★ Creator</span><span>{pct((coin.feeBps * (10_000 - coin.charityShare - coin.platformShare)) / 10_000)}</span></div>
            <div className="kv"><span>Rewards earned by the creator</span><span>{fmtEth(coin.creatorEarned, 6)} ETH</span></div>
            <div className="kv">
              <span>Creator</span>
              <span><Link href={`/profile/${coin.creator}`} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><WalletDot address={coin.creator} size={14} />{short(coin.creator)}</Link></span>
            </div>
          </div>

          <div className="panel pad">
            <span className="label">Charity</span>
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 10 }}>
              {charity && <CharityLogo name={charity.name} id={coin.charityId} size={44} />}
              <div>
                <h3 style={{ fontSize: 17 }}>{charity?.name || "—"}</h3>
                {charity && <div className="dim" style={{ fontSize: "0.8rem" }}>{charityMeta(charity.name, coin.charityId).category}{charityMeta(charity.name, coin.charityId).ein ? ` · EIN ${charityMeta(charity.name, coin.charityId).ein}` : ""}</div>}
              </div>
            </div>
            {charity?.website && <a className="muted" style={{ fontSize: 13 }} href={charity.website} target="_blank" rel="noreferrer">{charity.website.replace(/^https?:\/\//, "")} ↗</a>}
            <div style={{ marginTop: 10 }}>
              <div className="kv"><span>Donated by this coin</span><span className="lime">{fmtEth(coin.donated, 6)} ETH</span></div>
              {charity && <div className="kv"><span>Total received (all coins)</span><span>{fmtEth(charity.donated, 5)} ETH</span></div>}
              {charity && (
                <div className="kv">
                  <span>Payout</span>
                  <span>
                    {charityStatus(charity, dw) === "collected" ? <a href={explorer(`address/${charity.wallet}`)} target="_blank" rel="noreferrer">Donation wallet, forwarded in SOL ↗</a>
                      : charityStatus(charity) === "live" ? <a href={explorer(`address/${charity.wallet}`)} target="_blank" rel="noreferrer">Live to {short(charity.wallet)} ↗</a>
                      : charityStatus(charity) === "solana" ? "Sent in SOL, daily"
                      : "Held on-chain until connected"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {(meta?.description || meta?.twitter || meta?.telegram || meta?.website) && (
            <div className="panel pad">
              <div className="row"><span className="label">About</span><Socials twitter={meta?.twitter} telegram={meta?.telegram} website={meta?.website} /></div>
              {meta?.description && <p className="muted" style={{ marginTop: 10, fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{meta.description}</p>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function TradeBox({ token, symbol, coin, onDone }: { token: `0x${string}`; symbol: string; coin: Coin; onDone: () => void }) {
  const { address, isConnected, chainId } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  const ethBal = useBalance({ address, chainId: robinhood.id, query: { enabled: !!address } });
  const tokBal = useReadContract({
    address: token, abi: tokenAbi, functionName: "balanceOf",
    args: address ? [address] : undefined, query: { enabled: !!address, refetchInterval: 8_000 },
  });
  const tokenBalance = (tokBal.data as bigint | undefined) ?? 0n;
  const parsed = useMemo(() => { try { return amount ? parseEther(amount.replace(",", ".")) : 0n; } catch { return 0n; } }, [amount]);

  const quote = useReadContract({
    address: LAUNCHPAD || undefined, abi: launchpadAbi,
    functionName: side === "buy" ? "quoteBuy" : "quoteSell",
    args: [token, parsed], query: { enabled: parsed > 0n, refetchInterval: 5_000 },
  });
  const [out, fee] = (quote.data as readonly [bigint, bigint] | undefined) ?? [0n, 0n];
  const donation = (fee * BigInt(coin.charityShare)) / 10_000n;
  useEffect(() => { setMsg(null); setAmount(""); }, [side]);

  async function go() {
    setMsg(null);
    if (parsed <= 0n) return setMsg({ t: "err", m: "Enter an amount." });
    if (side === "sell" && parsed > tokenBalance) return setMsg({ t: "err", m: "Insufficient balance." });
    setBusy(true);
    try {
      const min = (out * (10_000n - SLIPPAGE_BPS)) / 10_000n;
      const call = side === "buy"
        ? ({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "buy", args: [token, min], value: parsed } as const)
        : ({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "sell", args: [token, parsed, min] } as const);
      // gas buffer: ETH transfers to the charity and seller make some wallets underestimate gas
      const gas = await client!.estimateContractGas({ ...call, account: address } as unknown as Parameters<NonNullable<typeof client>["estimateContractGas"]>[0]);
      const hash = await writeContractAsync({ ...call, gas: (gas * 13n) / 10n, chainId: robinhood.id } as unknown as Parameters<typeof writeContractAsync>[0]);
      setMsg({ t: "ok", m: "Transaction sent…" });
      const rc = await client!.waitForTransactionReceipt({ hash });
      if (rc.status !== "success") throw new Error("Transaction failed.");
      setMsg({ t: "ok", m: `${side === "buy" ? "Buy" : "Sell"} confirmed. Donation sent: ${fmtEth(donation, 6)} ETH ♥` });
      setAmount("");
      tokBal.refetch(); ethBal.refetch(); onDone();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  const quick = side === "buy"
    ? ["0.01", "0.05", "0.1", "0.5"].map((v) => ({ l: v, v }))
    : [25, 50, 75, 100].map((pc) => ({ l: `${pc}%`, v: formatEther((tokenBalance * BigInt(pc)) / 100n) }));

  return (
    <div className="panel pad">
      <div className="trade-tabs">
        <button className={`buy${side === "buy" ? " on" : ""}`} onClick={() => setSide("buy")}>Buy</button>
        <button className={`sell${side === "sell" ? " on" : ""}`} onClick={() => setSide("sell")}>Sell</button>
      </div>
      <div className="row" style={{ fontSize: 12, marginBottom: 8 }}>
        <span className="dim">Amount</span>
        <span className="dim mono">
          Balance: {side === "buy" ? `${ethBal.data ? fmtEth(ethBal.data.value) : "0"} ETH` : `${fmtTokens(tokenBalance)} ${symbol}`}
        </span>
      </div>
      <div className="amount">
        <input className="input" inputMode="decimal" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <span>{side === "buy" ? "ETH" : symbol || "TOKEN"}</span>
      </div>
      <div className="quick">{quick.map((q) => <button key={q.l} onClick={() => setAmount(q.v)}>{q.l}</button>)}</div>
      <div style={{ marginBottom: 14 }}>
        <div className="kv"><span>You receive (approx.)</span><span>{side === "buy" ? `${fmtTokens(out)} ${symbol}` : `${fmtEth(out, 6)} ETH`}</span></div>
        <div className="kv"><span>♥ Donation to charity</span><span className="lime">{fmtEth(donation, 6)} ETH</span></div>
        <div className="kv"><span>Total fee ({pct(coin.feeBps)})</span><span>{fmtEth(fee, 6)} ETH</span></div>
        <div className="kv"><span>Max slippage</span><span>5%</span></div>
      </div>
      {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}
      {!isConnected || chainId !== robinhood.id ? (
        <div style={{ display: "flex" }}><ConnectButton /></div>
      ) : (
        <button className={`btn big full ${side === "buy" ? "primary" : "danger"}`} disabled={busy || parsed <= 0n} onClick={go}>
          {busy ? "Processing…" : side === "buy" ? `Buy ${symbol}` : `Sell ${symbol}`}
        </button>
      )}
    </div>
  );
}

function MigrateBox({ token, onDone }: { token: `0x${string}`; onDone: () => void }) {
  const { isConnected, chainId } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  async function go() {
    setBusy(true); setMsg(null);
    try {
      const gas = await client!.estimateContractGas({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "migrate", args: [token] });
      const hash = await writeContractAsync({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "migrate", args: [token], gas: (gas * 3n) / 2n, chainId: robinhood.id });
      await client!.waitForTransactionReceipt({ hash });
      setMsg({ t: "ok", m: "Migration done!" });
      onDone();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="panel pad">
      <div className="notice ok" style={{ marginBottom: 14 }}>Bonding curve complete 🎉 Last step: move the liquidity to Uniswap. Anyone can do it.</div>
      {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}
      {!isConnected || chainId !== robinhood.id ? <div style={{ display: "flex" }}><ConnectButton /></div> : (
        <button className="btn primary big full" disabled={busy} onClick={go}>{busy ? "Migrating…" : "Migrate to Uniswap"}</button>
      )}
    </div>
  );
}

