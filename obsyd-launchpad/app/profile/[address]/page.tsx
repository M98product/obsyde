"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { isAddress } from "viem";
import { useAccount, useBalance, usePublicClient, useWriteContract } from "wagmi";
import CoinCard from "@/components/CoinCard";
import { WalletDot } from "@/components/Header";
import Tilt from "@/components/Tilt";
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
      setMsg({ t: "ok", m: "Rewards envoyés dans ton wallet ✓" });
      rewards.refetch(); bal.refetch();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap" style={{ paddingTop: 44 }}>
      <div style={{ display: "flex", gap: 18, alignItems: "center" }} className="fade-in">
        <WalletDot address={who} size={72} />
        <div>
          <div className="label">{me ? "Ton profil" : "Profil"}</div>
          <h1 className="mono" style={{ fontSize: 30, letterSpacing: "-.03em", marginTop: 6 }}>{short(who)}</h1>
          <div className="chips" style={{ marginTop: 8 }}>
            <button className="chip gray" style={{ cursor: "pointer" }} onClick={() => navigator.clipboard.writeText(who)}>Copier ⧉</button>
            <a className="chip gray" href={explorer(`address/${who}`)} target="_blank" rel="noreferrer">Blockscout ↗</a>
          </div>
        </div>
      </div>

      <div className="stats" style={{ marginTop: 28 }}>
        <Tilt className="panel stat" max={6}>
          <div className="label">Solde</div>
          <div className="stat-v">{bal.data ? fmtEth(bal.data.value, 4) : "…"} ETH</div>
          <div className="stat-s">{bal.data && usd(bal.data.value)}</div>
        </Tilt>
        <Tilt className="panel stat" max={6}>
          <div className="label">Rewards à réclamer</div>
          <div className="stat-v lime">{fmtEth(rewards.claimable, 6)} ETH</div>
          {me ? (
            <button className="btn primary sm" style={{ marginTop: 10 }} disabled={busy || rewards.claimable === 0n} onClick={claim}>
              {busy ? "…" : "Claim"}
            </button>
          ) : <div className="stat-s">{usd(rewards.claimable)}</div>}
        </Tilt>
        <Tilt className="panel stat" max={6}>
          <div className="label">Rewards gagnés (total)</div>
          <div className="stat-v">{fmtEth(earned, 6)} ETH</div>
          <div className="stat-s">{usd(earned)}</div>
        </Tilt>
        <Tilt className="panel stat" max={6}>
          <div className="label">Dons générés par ses coins</div>
          <div className="stat-v lime">{fmtEth(donatedByMyCoins, 6)} ETH</div>
          <div className="stat-s">{created.length} coin{created.length > 1 ? "s" : ""} créé{created.length > 1 ? "s" : ""}</div>
        </Tilt>
      </div>
      {msg && <div className={`notice ${msg.t}`} style={{ marginTop: 14 }}>{msg.m}</div>}

      <div className="section-h">
        <div className="tabs">
          <button className={tab === "created" ? "on" : ""} onClick={() => setTab("created")}>Coins créés ({created.length})</button>
          <button className={tab === "activity" ? "on" : ""} onClick={() => setTab("activity")}>Activité ({mine.length})</button>
        </div>
      </div>

      {tab === "created" ? (
        created.length === 0 ? (
          <div className="panel empty">
            Aucun coin créé. {me && <Link href="/create" className="lime">Créer mon premier coin →</Link>}
          </div>
        ) : (
          <div className="grid">{created.map((c) => <CoinCard key={c.address} coin={c} charity={charities[c.charityId]} ethUsd={ethUsd} />)}</div>
        )
      ) : (
        <div className="panel">
          {mine.length === 0 ? (
            <div className="empty">Aucune activité récente.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="trades">
                <thead><tr><th>Coin</th><th>Type</th><th>ETH</th><th>Quand</th></tr></thead>
                <tbody>
                  {mine.slice(0, 100).map((t) => (
                    <tr key={t.key}>
                      <td><Link href={`/coin/${t.token}`}>${names[t.token.toLowerCase()]?.symbol || short(t.token)}</Link></td>
                      <td className={t.isBuy ? "lime" : "red"}>{t.isBuy ? "Achat" : "Vente"}</td>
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
