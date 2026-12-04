"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/CoinCard";
import { WalletDot } from "@/components/Header";
import { useCharities, useEthUsd, useLatestCoins, useTrades } from "@/lib/hooks";
import { eth2usd, fmtEth, fmtUsd, short } from "@/lib/utils";

type Tab = "creators" | "coins" | "traders" | "charities";

export default function LeaderboardPage() {
  const ethUsd = useEthUsd();
  const { coins } = useLatestCoins(500);
  const { charities } = useCharities();
  const { trades } = useTrades(undefined, 0, 2_000_000n);
  const [tab, setTab] = useState<Tab>("creators");
  const val = (v: bigint) => (ethUsd ? `${fmtUsd(eth2usd(v, ethUsd))}` : `${fmtEth(v, 5)} ETH`);

  const creators = useMemo(() => {
    const m = new Map<string, { earned: bigint; donated: bigint; count: number }>();
    for (const c of coins) {
      const k = c.creator.toLowerCase();
      const e = m.get(k) ?? { earned: 0n, donated: 0n, count: 0 };
      e.earned += c.creatorEarned; e.donated += c.donated; e.count += 1;
      m.set(k, e);
    }
    return [...m.entries()].sort((a, b) => (b[1].donated > a[1].donated ? 1 : -1));
  }, [coins]);

  const traders = useMemo(() => {
    const m = new Map<string, { vol: bigint; n: number }>();
    for (const t of trades) {
      const k = t.trader.toLowerCase();
      const e = m.get(k) ?? { vol: 0n, n: 0 };
      e.vol += t.ethAmount; e.n += 1;
      m.set(k, e);
    }
    return [...m.entries()].sort((a, b) => (b[1].vol > a[1].vol ? 1 : -1));
  }, [trades]);

  const topCoins = useMemo(() => [...coins].sort((a, b) => (b.donated > a.donated ? 1 : -1)), [coins]);
  const topCharities = useMemo(() => charities.map((c, id) => ({ ...c, id })).sort((a, b) => (b.donated > a.donated ? 1 : -1)), [charities]);

  return (
    <div className="wrap" style={{ paddingTop: 44 }}>
      <div className="label">Classement</div>
      <h1 className="h-title" style={{ margin: "12px 0 24px" }}>Ceux qui font le plus de bien</h1>
      <div className="tabs" style={{ display: "inline-flex", marginBottom: 16 }}>
        {([["creators", "Créateurs"], ["coins", "Coins"], ["traders", "Traders"], ["charities", "Associations"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      <div className="panel">
        {tab === "creators" && (creators.length === 0 ? <div className="empty">Rien pour l&apos;instant.</div> : creators.slice(0, 50).map(([addr, e], i) => (
          <Row key={addr} i={i} href={`/profile/${addr}`} left={<><WalletDot address={addr} size={34} /><div><b className="mono">{short(addr)}</b><div className="dim" style={{ fontSize: 12 }}>{e.count} coin{e.count > 1 ? "s" : ""} · {fmtEth(e.earned, 5)} ETH de rewards</div></div></>}
            right={<><div className="lime mono">{val(e.donated)}</div><div className="dim" style={{ fontSize: 12 }}>donnés</div></>} />
        )))}
        {tab === "coins" && (topCoins.length === 0 ? <div className="empty">Rien pour l&apos;instant.</div> : topCoins.slice(0, 50).map((c, i) => (
          <Row key={c.address} i={i} href={`/coin/${c.address}`} left={<><Avatar src={c.meta.image} name={c.name} size="sm" /><div><b>{c.name}</b> <span className="mono muted" style={{ fontSize: 12 }}>${c.symbol}</span><div className="dim" style={{ fontSize: 12 }}>♥ {charities[c.charityId]?.name} · vol. {fmtEth(c.volume, 3)} ETH</div></div></>}
            right={<><div className="lime mono">{val(c.donated)}</div><div className="dim" style={{ fontSize: 12 }}>donnés</div></>} />
        )))}
        {tab === "traders" && (traders.length === 0 ? <div className="empty">Rien pour l&apos;instant.</div> : traders.slice(0, 50).map(([addr, e], i) => (
          <Row key={addr} i={i} href={`/profile/${addr}`} left={<><WalletDot address={addr} size={34} /><div><b className="mono">{short(addr)}</b><div className="dim" style={{ fontSize: 12 }}>{e.n} trades</div></div></>}
            right={<><div className="mono">{val(e.vol)}</div><div className="dim" style={{ fontSize: 12 }}>volume</div></>} />
        )))}
        {tab === "charities" && (topCharities.length === 0 ? <div className="empty">Rien pour l&apos;instant.</div> : topCharities.map((c, i) => (
          <Row key={c.id} i={i} href="/associations" left={<><div className="avatar sm">♥</div><div><b>{c.name}</b><div className="dim" style={{ fontSize: 12 }}>{coins.filter((x) => x.charityId === c.id).length} coins la soutiennent</div></div></>}
            right={<><div className="lime mono">{val(c.donated)}</div><div className="dim" style={{ fontSize: 12 }}>reçus</div></>} />
        )))}
      </div>
    </div>
  );
}

function Row({ i, href, left, right }: { i: number; href: string; left: React.ReactNode; right: React.ReactNode }) {
  return (
    <Link href={href} className="feed-item" style={{ padding: "14px 20px", gap: 14, borderTop: i ? undefined : 0 }}>
      <span className={`rank${i < 3 ? ` r${i + 1}` : ""}`}>{i + 1}</span>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flex: 1, minWidth: 0 }}>{left}</div>
      <div style={{ textAlign: "right" }}>{right}</div>
    </Link>
  );
}
