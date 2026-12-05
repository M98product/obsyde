"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { isAddress } from "viem";
import { useAccount, useBalance, usePublicClient, useWriteContract } from "wagmi";
import CoinCard from "@/components/CoinCard";
import { WalletDot } from "@/components/Header";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, explorer, robinhood } from "@/lib/config";
import { useCharities, useCoinNames, useEthUsd, useLatestCoins, useRewards, useTrades } from "@/lib/hooks";
import { ago, errMsg, eth2usd, fmtEth, fmtUsd, short } from "@/lib/utils";

export default function ProfilePage() {
  const params = useParams<{ address: string }>();
  const who = (isAddress(params.address) ? params.address : undefined) as `0x${string}` | undefined;
  const { address } = useAccount();
  const me = !!who && address?.toLowerCase() === who.toLowerCase();
  const ethUsd = useEthUsd();
  const bal = useBalance({ address: who, chainId: robinhood.id, query: { enabled: !!who } });
  const rewards = useRewards(who);
  const { coins } = useLatestCoins(500);
  const { charities } = useCharities();
  const names = useCoinNames();
  const { trades } = useTrades(undefined, 0, 2_000_000n);
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [tab, setTab] = useState<"created" | "activity">("created");

  const created = useMemo(() => coins.filter((c) => c.creator.toLowerCase() === who?.toLowerCase()), [coins, who]);
  const mine = useMemo(() => trades.filter((t) => t.trader.toLowerCase() === who?.toLowerCase()), [trades, who]);
  const donatedByMyCoins = created.reduce((s, c) => s + c.donated, 0n);
  const earned = rewards.claimable + rewards.claimed;

  if (!who) return <div className="wrap empty">Adresse invalide.</div>;
  const usd = (v: bigint) => (ethUsd ? fmtUsd(eth2usd(v, ethUsd)) : "");

  async function claim() {
    setBusy(true); setMsg(null);
    try {
      const hash = await writeContractAsync({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "claimRewards", chainId: robinhood.id });
      await client!.waitForTransactionReceipt({ hash });
      setMsg({ t: "ok", m: "Rewards sent to your wallet ✓" });
      rewards.refetch(); bal.refetch();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap page">
      <Link href="/" className="back">← All coins</Link>
      <div className="trader-head">
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <WalletDot size={64} />
          <div>
            <h1>{me ? "Your profile" : short(who)}</h1>
            <div className="sub">
              <span>{short(who)}</span>·
              <button className="link-btn" onClick={() => navigator.clipboard.writeText(who)}>Copy address</button>·
              <a className="link-btn" href={explorer(`address/${who}`)} target="_blank" rel="noreferrer">View on Blockscout</a>
            </div>
          </div>
        </div>
        <dl className="stats">
          <div><dt>Wallet balance</dt><dd>{bal.data ? fmtEth(bal.data.value, 4) : "…"} ETH</dd></div>
          <div><dt>Coins created</dt><dd>{created.length}</dd></div>
          <div><dt>Donations generated</dt><dd className="up">{fmtEth(donatedByMyCoins, 5)} ETH</dd></div>
        </dl>
      </div>

      <div className="panel pad rewards-box">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <span className="rw-pfp lg"><WalletDot size={40} /></span>
            <h2 style={{ fontSize: "1.05rem" }}>Creator rewards</h2>
          </div>
          <p className="muted" style={{ fontSize: "0.9rem" }}>
            Your share of the trading fees on the coins {me ? "you" : "this wallet"} created. It builds up with every trade and stays in the contract until it&apos;s claimed.
          </p>
        </div>
        <dl className="stats">
          <div><dt>Ready to claim</dt><dd>{fmtEth(rewards.claimable, 6)} ETH</dd></div>
          <div><dt>Earned in total</dt><dd>{fmtEth(earned, 6)} ETH</dd></div>
          {ethUsd > 0 && <div><dt>Total in USD</dt><dd>{usd(earned)}</dd></div>}
        </dl>
        {me && (
          <button className="btn primary" disabled={busy || rewards.claimable === 0n} onClick={claim}>
            {busy ? "Claiming…" : rewards.claimable === 0n ? "Nothing to claim yet" : "Claim rewards"}
          </button>
        )}
      </div>
      {msg && <div className={`notice ${msg.t}`} style={{ marginTop: 14 }}>{msg.m}</div>}

      <div className="section-h" style={{ marginBottom: 0 }}>
        <div className="tabs" style={{ flex: 1 }}>
          <button className={tab === "created" ? "on" : ""} onClick={() => setTab("created")}>Coins created ({created.length})</button>
          <button className={tab === "activity" ? "on" : ""} onClick={() => setTab("activity")}>Activity ({mine.length})</button>
        </div>
      </div>

      {tab === "created" ? (
        created.length === 0 ? (
          <div className="panel empty">
            No coins created. {me && <Link href="/create" className="lime">Create my first coin →</Link>}
          </div>
        ) : (
          <div className="grid">{created.map((c) => <CoinCard key={c.address} coin={c} charity={charities[c.charityId]} ethUsd={ethUsd} />)}</div>
        )
      ) : (
        <div className="panel">
          {mine.length === 0 ? (
            <div className="empty">No recent activity.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="trades">
                <thead><tr><th>Coin</th><th>Type</th><th>ETH</th><th>When</th></tr></thead>
                <tbody>
                  {mine.slice(0, 100).map((t) => (
                    <tr key={t.key}>
                      <td><Link href={`/coin/${t.token}`}>${names[t.token.toLowerCase()]?.symbol || short(t.token)}</Link></td>
                      <td className={t.isBuy ? "lime" : "red"}>{t.isBuy ? "Buy" : "Sell"}</td>
                      <td>{fmtEth(t.ethAmount, 5)}</td>
                      <td><a className="muted" href={explorer(`tx/${t.hash}`)} target="_blank" rel="noreferrer">{ago(t.timestamp)} ↗</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
