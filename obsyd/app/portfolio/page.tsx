"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cut, isAddress, many, pct, plural, usd } from "@/lib/client";
import type { CoinView } from "@/lib/views";
import { useApp, useLive } from "@/components/app";
import { Banner } from "@/components/scene";
import { Bones, Empty, Ico, Pic } from "@/components/bits";

type Held = { mint: string; amount: number; value: number | null; share: number; coin: CoinView; dev: { id: string; wallet: string; x: { handle: string; image: string | null } | null; projects: number } };
export default function Portfolio() {
  const { me, ready, connect } = useApp(), [typed, setTyped] = useState(""), [look, setLook] = useState<string | null>(null);
  useEffect(() => { const w = new URLSearchParams(location.search).get("wallet"); if (w && isAddress(w)) setLook(w); }, []);
  useEffect(() => { if (me?.wallet && !look && !new URLSearchParams(location.search).get("wallet")) setLook(me.wallet); }, [me?.wallet]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error } = useLive<{ wallet: string; held: Held[] }>(look ? `/api/portfolio?wallet=${look}` : null, 30_000);
  const total = data?.held.reduce((s, h) => s + (h.value ?? 0), 0) ?? 0;
  return (
    <div className="page">
      <Banner k="grove" title="Portfolio" text="The dev coins and projects a wallet holds, and the devs behind them." />
      <form className="filters" onSubmit={(e) => { e.preventDefault(); if (isAddress(typed)) setLook(typed.trim()); }}>
        <label className="search"><Ico k="search" /><input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Look at any wallet: paste its address" aria-label="Wallet address" spellCheck={false} /></label>
        <button className="btn" disabled={!isAddress(typed)}>Look</button>
        {ready && !me?.wallet && <button type="button" className="btn white" onClick={() => connect()}>Connect yours</button>}
        {me?.wallet && look !== me.wallet && <button type="button" className="btn" onClick={() => setLook(me.wallet)}>Back to yours</button>}
      </form>
      {!look ? <Empty title="Whose coins?"><p>Connect your wallet or paste any address. Everything shown here is public on Solana.</p></Empty> : !data ? (error ? <p className="warn"><Ico k="info" />{error}</p> : <Bones n={5} />) : data.held.length ? (
        <>
          <dl className="tiles three"><div><dt>Wallet</dt><dd>{cut(data.wallet)}</dd><small>{look === me?.wallet ? "Yours" : "Looked at, not connected"}</small></div><div><dt>Coins held</dt><dd>{data.held.length}</dd><small>{plural(new Set(data.held.map((h) => h.dev.wallet)).size, "dev")}</small></div><div><dt>Worth</dt><dd>{usd(total)}</dd><small>At the price of right now</small></div></dl>
          <div className="coinlines">{[...data.held].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).map((h) => (
            <Link key={h.mint} className="coinline" href={`/dev/${h.dev.id}`}>
              <Pic src={h.coin.image} name={h.coin.symbol} size={40} />
              <span className="txt"><b>${h.coin.symbol}</b><small>{h.coin.kind === "dev" ? "Dev coin" : "Project"} of {h.dev.x ? "@" + h.dev.x.handle : cut(h.dev.wallet)}</small></span>
              <span className="pairtag">{h.coin.kind === "dev" ? plural(h.dev.projects, "project") + " paired" : "paired"}</span>
              <span className="curve"><small>{many(h.amount)} held · {pct(h.share, 2)} of the supply</small></span>
              <span className="num"><b>{usd(h.value)}</b></span>
            </Link>
          ))}</div>
        </>
      ) : <Empty title="No coin from here in this wallet"><p>{cut(data.wallet)} holds none of the coins launched or linked on Obsyd.</p><Link className="btn white" href="/leaderboard">See the devs</Link></Empty>}
    </div>
  );
}
