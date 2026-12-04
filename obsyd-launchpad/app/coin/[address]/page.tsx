"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatEther, isAddress, parseEther } from "viem";
import { useAccount, useBalance, usePublicClient, useReadContract, useReadContracts, useWriteContract } from "wagmi";
import { Avatar } from "@/components/CoinCard";
import { ConnectButton } from "@/components/Header";
import { launchpadAbi, tokenAbi } from "@/lib/abi";
import { LAUNCHPAD, explorer, robinhood } from "@/lib/config";
import { useCharities, useEthUsd, useTrades } from "@/lib/hooks";
import type { Coin } from "@/lib/utils";
import { ago, errMsg, fmtEth, fmtTokens, fmtUsd, mcapEth, priceEth, progress, short } from "@/lib/utils";

const PriceChart = dynamic(() => import("@/components/PriceChart"), { ssr: false });
const SLIPPAGE_BPS = 500n; // 5 %

export default function CoinPage() {
  const params = useParams<{ address: string }>();
  const token = (isAddress(params.address) ? params.address : undefined) as `0x${string}` | undefined;
  const ethUsd = useEthUsd();
  const { charities } = useCharities();
  const [refresh, setRefresh] = useState(0);

  const coinQ = useReadContract({
    address: LAUNCHPAD || undefined,
    abi: launchpadAbi,
    functionName: "getCoin",
    args: token ? [token] : undefined,
    query: { enabled: !!LAUNCHPAD && !!token, refetchInterval: 6_000 },
  });
  const coin = coinQ.data as unknown as Coin | undefined;

  const meta = useReadContracts({
    contracts: [
      { address: token, abi: tokenAbi, functionName: "name" },
      { address: token, abi: tokenAbi, functionName: "symbol" },
    ],
    query: { enabled: !!token },
  });
  const name = (meta.data?.[0]?.result as string) || "";
  const symbol = (meta.data?.[1]?.result as string) || "";

  const { trades, loading } = useTrades(token, refresh);
  const startPrice = coin ? Number(1.5e18) / Number(1_073_000_000n * 10n ** 18n) : 0;
  const firstPrice = useMemo(() => {
    if (!coin) return startPrice;
    // prix de départ réel : réserves avant le premier trade
    return trades.length
      ? (() => {
          const t = [...trades].sort((a, b) => Number(a.timestamp - b.timestamp))[0];
          const k = Number(t.virtualEth) * Number(t.virtualTokens);
          const ve = t.isBuy ? Number(t.virtualEth) - Number(t.ethAmount) : Number(t.virtualEth) + Number(t.ethAmount);
          return ve / (k / ve);
        })()
      : priceEth(coin);
  }, [trades, coin, startPrice]);

  if (!token) return <div className="wrap empty">Adresse invalide.</div>;
  if (!LAUNCHPAD) return <div className="wrap empty">Contrat non configuré.</div>;
  if (coinQ.isLoading) return <div className="wrap empty">Chargement…</div>;
  if (!coin || coin.creator === "0x0000000000000000000000000000000000000000")
    return <div className="wrap empty">Ce coin n&apos;existe pas sur Obsyd.</div>;

  const charity = charities[coin.charityId];
  const p = progress(coin);
  const mcap = mcapEth(coin);
  const price = priceEth(coin);
  const usd = (eth: number) => (ethUsd ? fmtUsd(eth * ethUsd) : `${fmtEth(eth)} ETH`);

  return (
    <div className="wrap" style={{ paddingTop: 28 }}>
      <Link href="/" className="muted" style={{ fontSize: 14 }}>
        ← Tous les coins
      </Link>

      <div className="row" style={{ marginTop: 18, flexWrap: "wrap", gap: 18 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center", minWidth: 0 }}>
          <Avatar src={coin.image} name={name} lg />
          <div style={{ minWidth: 0 }}>
            <h1 style={{ fontSize: 30, letterSpacing: "-.03em" }}>
              {name || "…"} <span className="mono muted" style={{ fontSize: 16 }}>${symbol}</span>
            </h1>
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <span className="chip">♥ {charity?.name || "Association"}</span>
              <a className="chip gray mono" href={explorer(`token/${token}`)} target="_blank" rel="noreferrer">
                {short(token)} ↗
              </a>
              <button
                className="chip gray"
                style={{ cursor: "pointer" }}
                onClick={() => navigator.clipboard.writeText(token)}
              >
                Copier le CA
              </button>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 28 }}>
          <div>
            <div className="label">Market cap</div>
            <div className="mono" style={{ fontSize: 22, marginTop: 4 }}>{usd(mcap)}</div>
          </div>
          <div>
            <div className="label">Donné</div>
            <div className="mono lime" style={{ fontSize: 22, marginTop: 4 }}>
              {usd(Number(formatEther(coin.donated)))}
            </div>
          </div>
        </div>
      </div>

      <div className="coin-layout">
        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
          <div className="panel" style={{ padding: 12 }}>
            <div className="row" style={{ padding: "4px 8px 10px" }}>
              <span className="label">Prix {ethUsd ? "(USD)" : "(ETH)"} · bougies 1 min</span>
              <span className="mono" style={{ fontSize: 13 }}>
                {ethUsd ? `$${(price * ethUsd).toPrecision(4)}` : `${price.toPrecision(4)} ETH`}
              </span>
            </div>
            <PriceChart trades={trades} ethUsd={ethUsd} startPrice={firstPrice} />
          </div>

          <div className="panel">
            <div className="row pad" style={{ paddingBottom: 6 }}>
              <h3 style={{ fontSize: 16 }}>Transactions</h3>
              <span className="dim mono" style={{ fontSize: 12 }}>{trades.length} trades</span>
            </div>
            {loading ? (
              <div className="empty" style={{ padding: 30 }}>Chargement…</div>
            ) : trades.length === 0 ? (
              <div className="empty" style={{ padding: 30 }}>Aucun trade pour l&apos;instant.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="trades">
                  <thead>
                    <tr>
                      <th>Wallet</th>
                      <th>Type</th>
                      <th>ETH</th>
                      <th>{symbol || "Tokens"}</th>
                      <th>Don</th>
                      <th>Quand</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...trades]
                      .sort((a, b) => Number(b.timestamp - a.timestamp))
                      .slice(0, 60)
                      .map((t) => (
                        <tr key={t.hash + t.trader + t.tokenAmount}>
                          <td>
                            <a href={explorer(`address/${t.trader}`)} target="_blank" rel="noreferrer">{short(t.trader)}</a>
                          </td>
                          <td className={t.isBuy ? "lime" : "red"}>{t.isBuy ? "Achat" : "Vente"}</td>
                          <td>{fmtEth(t.ethAmount, 5)}</td>
                          <td>{fmtTokens(t.tokenAmount)}</td>
                          <td className="lime">{fmtEth(t.fee / 2n, 6)}</td>
                          <td>
                            <a href={explorer(`tx/${t.hash}`)} target="_blank" rel="noreferrer" className="muted">
                              {ago(t.timestamp)} ↗
                            </a>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          {coin.migrated ? (
            <div className="panel pad">
              <div className="notice ok" style={{ marginBottom: 14 }}>
                Ce coin a rempli sa bonding curve. Sa liquidité est maintenant sur Uniswap (LP brûlés).
              </div>
              <a
                className="btn primary big full"
                href={`https://app.uniswap.org/swap?chain=robinhood&inputCurrency=ETH&outputCurrency=${token}`}
                target="_blank"
                rel="noreferrer"
              >
                Trader sur Uniswap ↗
              </a>
            </div>
          ) : coin.complete ? (
            <MigrateBox token={token} onDone={() => { setRefresh((x) => x + 1); coinQ.refetch(); }} />
          ) : (
            <TradeBox token={token} symbol={symbol} onDone={() => { setRefresh((x) => x + 1); coinQ.refetch(); }} />
          )}

          <div className="panel pad">
            <div className="row" style={{ marginBottom: 10 }}>
              <span className="label">Bonding curve</span>
              <span className="mono" style={{ fontSize: 13 }}>{coin.complete ? "100" : p.toFixed(2)} %</span>
            </div>
            <div className="bar" style={{ height: 8 }}>
              <div style={{ width: `${coin.complete ? 100 : p}%` }} />
            </div>
            <p className="dim" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>
              Quand la curve atteint 100 % (~4,25 ETH), la liquidité part sur Uniswap et les LP sont brûlés.
              {!coin.migrated && " Avant ça, le token ne peut pas être transféré entre wallets : seulement acheté ou vendu ici."}
            </p>
            <div style={{ marginTop: 10 }}>
              <div className="kv"><span>ETH dans la curve</span><span>{fmtEth(coin.realEth)} ETH</span></div>
              <div className="kv"><span>Volume</span><span>{fmtEth(coin.volume)} ETH</span></div>
              <div className="kv"><span>Créateur</span><span><a href={explorer(`address/${coin.creator}`)} target="_blank" rel="noreferrer">{short(coin.creator)}</a></span></div>
            </div>
          </div>

          <div className="panel pad">
            <span className="label">Association</span>
            <h3 style={{ marginTop: 8, fontSize: 18 }}>{charity?.name || "—"}</h3>
            {charity?.website && (
              <a className="muted" style={{ fontSize: 13 }} href={charity.website} target="_blank" rel="noreferrer">
                {charity.website.replace(/^https?:\/\//, "")} ↗
              </a>
            )}
            <div style={{ marginTop: 10 }}>
              <div className="kv"><span>Donné par ce coin</span><span className="lime">{fmtEth(coin.donated, 6)} ETH</span></div>
              {charity && (
                <div className="kv">
                  <span>Wallet</span>
                  <span><a href={explorer(`address/${charity.wallet}`)} target="_blank" rel="noreferrer">{short(charity.wallet)} ↗</a></span>
                </div>
              )}
            </div>
          </div>

          {coin.description && (
            <div className="panel pad">
              <span className="label">À propos</span>
              <p className="muted" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{coin.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TradeBox({ token, symbol, onDone }: { token: `0x${string}`; symbol: string; onDone: () => void }) {
  const { address, isConnected, chainId } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  const ethBal = useBalance({ address, chainId: robinhood.id, query: { enabled: !!address } });
  const tokBal = useReadContract({
    address: token,
    abi: tokenAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address, refetchInterval: 8_000 },
  });
  const tokenBalance = (tokBal.data as bigint | undefined) ?? 0n;

  const parsed = useMemo(() => {
    try {
      return amount ? parseEther(amount.replace(",", ".")) : 0n;
    } catch {
      return 0n;
    }
  }, [amount]);

  const quote = useReadContract({
    address: LAUNCHPAD || undefined,
    abi: launchpadAbi,
    functionName: side === "buy" ? "quoteBuy" : "quoteSell",
    args: [token, parsed],
    query: { enabled: parsed > 0n, refetchInterval: 5_000 },
  });
  const [out, fee] = (quote.data as readonly [bigint, bigint] | undefined) ?? [0n, 0n];

  useEffect(() => setMsg(null), [side]);

  async function go() {
    setMsg(null);
    if (parsed <= 0n) return setMsg({ t: "err", m: "Entre un montant." });
    if (side === "sell" && parsed > tokenBalance) return setMsg({ t: "err", m: "Solde insuffisant." });
    setBusy(true);
    try {
      const min = (out * (10_000n - SLIPPAGE_BPS)) / 10_000n;
      const hash =
        side === "buy"
          ? await writeContractAsync({
              address: LAUNCHPAD as `0x${string}`,
              abi: launchpadAbi,
              functionName: "buy",
              args: [token, min],
              value: parsed,
              chainId: robinhood.id,
            })
          : await writeContractAsync({
              address: LAUNCHPAD as `0x${string}`,
              abi: launchpadAbi,
              functionName: "sell",
              args: [token, parsed, min],
              chainId: robinhood.id,
            });
      setMsg({ t: "ok", m: "Transaction envoyée…" });
      const rc = await client!.waitForTransactionReceipt({ hash });
      if (rc.status !== "success") throw new Error("La transaction a échoué.");
      setMsg({ t: "ok", m: `${side === "buy" ? "Achat" : "Vente"} confirmé. Don envoyé : ${fmtEth(fee / 2n, 6)} ETH ♥` });
      setAmount("");
      tokBal.refetch();
      ethBal.refetch();
      onDone();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  const quick =
    side === "buy"
      ? ["0.01", "0.05", "0.1", "0.5"].map((v) => ({ l: `${v}`, v }))
      : [25, 50, 75, 100].map((pc) => ({ l: `${pc}%`, v: formatEther((tokenBalance * BigInt(pc)) / 100n) }));

  return (
    <div className="panel pad">
      <div className="trade-tabs">
        <button className={`buy${side === "buy" ? " on" : ""}`} onClick={() => setSide("buy")}>Acheter</button>
        <button className={`sell${side === "sell" ? " on" : ""}`} onClick={() => setSide("sell")}>Vendre</button>
      </div>
      <div className="row" style={{ fontSize: 12, marginBottom: 8 }}>
        <span className="dim">Montant</span>
        <span className="dim mono">
          Solde :{" "}
          {side === "buy" ? `${ethBal.data ? fmtEth(ethBal.data.value) : "0"} ETH` : `${fmtTokens(tokenBalance)} ${symbol}`}
        </span>
      </div>
      <div className="amount">
        <input className="input" inputMode="decimal" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <span>{side === "buy" ? "ETH" : symbol || "TOKEN"}</span>
      </div>
      <div className="quick">
        {quick.map((q) => (
          <button key={q.l} onClick={() => setAmount(q.v)}>{q.l}</button>
        ))}
      </div>
      <div style={{ marginBottom: 14 }}>
        <div className="kv">
          <span>Tu reçois (env.)</span>
          <span>{side === "buy" ? `${fmtTokens(out)} ${symbol}` : `${fmtEth(out, 6)} ETH`}</span>
        </div>
        <div className="kv"><span>Don à l&apos;association</span><span className="lime">{fmtEth(fee / 2n, 6)} ETH</span></div>
        <div className="kv"><span>Frais plateforme</span><span>{fmtEth(fee - fee / 2n, 6)} ETH</span></div>
        <div className="kv"><span>Slippage max</span><span>5 %</span></div>
      </div>
      {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}
      {!isConnected || chainId !== robinhood.id ? (
        <div style={{ display: "flex" }}><ConnectButton /></div>
      ) : (
        <button className={`btn big full ${side === "buy" ? "primary" : ""}`} style={side === "sell" ? { background: "var(--red)", borderColor: "var(--red)", color: "#fff" } : {}} disabled={busy || parsed <= 0n} onClick={go}>
          {busy ? "En cours…" : side === "buy" ? "Acheter" : "Vendre"}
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
    setBusy(true);
    setMsg(null);
    try {
      const gas = await client!.estimateContractGas({
        address: LAUNCHPAD as `0x${string}`,
        abi: launchpadAbi,
        functionName: "migrate",
        args: [token],
      });
      const hash = await writeContractAsync({
        address: LAUNCHPAD as `0x${string}`,
        abi: launchpadAbi,
        functionName: "migrate",
        args: [token],
        gas: (gas * 3n) / 2n, // marge : la création de paire Uniswap est gourmande
        chainId: robinhood.id,
      });
      await client!.waitForTransactionReceipt({ hash });
      setMsg({ t: "ok", m: "Migration effectuée !" });
      onDone();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel pad">
      <div className="notice ok" style={{ marginBottom: 14 }}>
        Bonding curve remplie 🎉 La dernière étape : envoyer la liquidité sur Uniswap. N&apos;importe qui peut le faire.
      </div>
      {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 12 }}>{msg.m}</div>}
      {!isConnected || chainId !== robinhood.id ? (
        <div style={{ display: "flex" }}><ConnectButton /></div>
      ) : (
        <button className="btn primary big full" disabled={busy} onClick={go}>
          {busy ? "Migration…" : "Migrer vers Uniswap"}
        </button>
      )}
    </div>
  );
}
