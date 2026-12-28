"use client";
import { useState } from "react";
import { ask, many, signTxs, sol as inSol, usd, type Told } from "@/lib/client";
import { NeedWallet, useApp, useLive } from "@/components/app";
import { Banner } from "@/components/scene";
import { Bones, Empty, Ico, Pic } from "@/components/bits";

type Fees = { sol: number | null; total: number; claimable: boolean; waiting: { mint: string | null; symbol: string; amount: number; sol: number | null }[]; coins: { mint: string; name: string; symbol: string; image: string | null; kind: string; holders: boolean; paidIn: string; rate: number | null; onCurve: number; onCurveSol: number | null; bonded: boolean }[] };
export default function FeesPage() {
  const { me, ready, toast } = useApp(), w = me?.wallet ?? null, { data, error, again } = useLive<Fees>(w ? "/api/fees" : null, 25_000), [busy, setBusy] = useState("");
  if (ready && !w) return <NeedWallet title="Creator fees" text="Connect the wallet you launch with to see what each coin earned you and what is waiting to be claimed." />;
  if (!data) return <div className="page">{error ? <p className="warn"><Ico k="info" />{error}</p> : <Bones n={6} />}</div>;
  async function claim() {
    setBusy("Preparing…");
    try {
      const { txs } = await ask<{ txs: string[] }>("/api/fees/claim", {}); setBusy(txs.length > 1 ? `Sign ${txs.length} transactions in your wallet…` : "Sign it in your wallet…");
      const signed = await signTxs(w!, txs); setBusy("Sent to Solana…");
      const r = await ask<{ pending: boolean }>("/api/tx/send", { txs: signed }); toast(r.pending ? "Sent. Solana is slow to confirm, look again in a minute." : "Fees claimed"); again();
    } catch (e) { toast((e as Told).message, true); } finally { setBusy(""); }
  }
  const money = (v: number | null) => (v == null ? "–" : data.sol ? usd(v * data.sol) : inSol(v));
  return (
    <div className="page">
      <Banner k="mill" title="Creator fees" text="What your coins earned and has not been claimed yet, read from Solana." />
      <section className="claim">
        <div><small>Waiting for you</small><b>{money(data.total)}</b><span>{inSol(data.total)} in all</span></div>
        <ul>{data.waiting.length ? data.waiting.map((x) => <li key={x.symbol}><span>{x.mint ? "$" : ""}{x.symbol}</span><b>{x.mint ? many(x.amount) : inSol(x.amount)}</b>{x.mint && <small>{x.sol == null ? "" : inSol(x.sol)}</small>}</li>) : <li className="quiet">Nothing collected in your vault yet.</li>}</ul>
        <button type="button" className="btn white" disabled={!!busy || !data.claimable} onClick={claim}>{busy || (data.claimable ? "Claim everything" : "Nothing to claim")}</button>
      </section>
      <p className="quiet">Fees of a project are paid in the coin it is paired with, so most of yours arrive in your own dev coin. Claiming sends them to your wallet; pump.fun takes no fee for it, Solana takes its network fee.</p>
      <section className="sec">
        <header><h2>Coin by coin</h2></header>
        {data.coins.length ? (
          <div className="table fees" role="table" aria-label="Fees by coin">
            <div className="tr head" role="row"><span role="columnheader">Coin</span><span role="columnheader">Paid in</span><span role="columnheader" className="num">Your rate</span><span role="columnheader" className="num">Still on its curve</span></div>
            {data.coins.map((c) => (
              <div className="tr" role="row" key={c.mint}>
                <span role="cell" className="who"><Pic src={c.image} name={c.symbol} size={32} /><span className="txt"><b>{c.name}</b><small>${c.symbol} · {c.kind === "dev" ? "dev coin" : "project"}</small></span></span>
                <span role="cell" data-label="Paid in">{c.paidIn === "SOL" ? "SOL" : "$" + c.paidIn}</span>
                <span role="cell" className="num" data-label="Your rate">{c.holders ? "To its holders" : c.rate ? `${c.rate.toFixed(2)}%` : "pump.fun’s schedule"}</span>
                <span role="cell" className="num" data-label="Still on its curve">{c.onCurve > 0 ? <>{c.paidIn === "SOL" ? inSol(c.onCurve) : `${many(c.onCurve)} $${c.paidIn}`}<small> {money(c.onCurveSol)}</small></> : "0"}</span>
              </div>
            ))}
          </div>
        ) : <Empty title="No coin yet"><p>Fees start with your first launch.</p></Empty>}
      </section>
    </div>
  );
}
