"use client";
import { useEffect, useMemo, useState } from "react";
import { ask, cut, isAddress, many, pct, sol as inSol, usd } from "@/lib/client";
import { NeedWallet, useApp } from "@/components/app";
import { Banner } from "@/components/scene";
import { Bones, Copy, Ico, Pic } from "@/components/bits";

type Kept = { address: string; label: string };
type Read = { sol: number | null; coins: { mint: string; name: string; symbol: string; image: string | null; kind: string; priceSol: number | null }[]; wallets: { address: string; sol: number; coins: { mint: string; amount: number }[] }[] };
const KEY = "obsyd.wallets";

export default function Wallets() {
  const { me, ready, toast } = useApp(), w = me?.wallet ?? null, [kept, setKept] = useState<Kept[] | null>(null), [text, setText] = useState(""), [data, setData] = useState<Read | null>(null), [error, setError] = useState(""), [n, setN] = useState(0);
  useEffect(() => { try { setKept(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { setKept([]); } }, []);
  const save = (l: Kept[]) => { setKept(l); try { localStorage.setItem(KEY, JSON.stringify(l)); } catch {} };
  useEffect(() => { if (!w || !kept) return; let on = true; ask<Read>("/api/wallets", { wallets: kept.map((k) => k.address) }).then((j) => { if (on) { setData(j); setError(""); } }, (e) => on && setError(e.message)); return () => { on = false; }; }, [w, kept, n]);
  const rows = useMemo(() => {
    if (!data) return []; const price = new Map(data.coins.map((c) => [c.mint, c.priceSol]));
    return data.wallets.map((x) => ({ ...x, label: x.address === w ? "Dev wallet" : kept?.find((k) => k.address === x.address)?.label || "Wallet", worth: x.coins.reduce((s, h) => s + h.amount * (price.get(h.mint) ?? 0), 0) }));
  }, [data, kept, w]);
  if (ready && !w) return <NeedWallet title="Your wallets" text="Connect your dev wallet, then add the other wallets you launch with. You see what each one holds of your coins." />;
  if (!kept || !w) return <div className="page"><Bones n={5} /></div>;

  function add(e: React.FormEvent) {
    e.preventDefault(); const found = text.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean), good = [...new Set(found.filter(isAddress))].filter((a) => a !== w && !kept!.some((k) => k.address === a));
    if (!good.length) return toast(found.length ? "No new Solana address in what you pasted." : "Paste one or several wallet addresses.", true);
    if (kept!.length + good.length > 39) return toast("That is more than 40 wallets. Remove some first.", true);
    save([...kept!, ...good.map((address, i) => ({ address, label: `Wallet ${kept!.length + i + 1}` }))]); setText(""); toast(`${good.length} wallet${good.length > 1 ? "s" : ""} added`);
  }
  const totalSol = rows.reduce((s, r) => s + r.sol, 0), totalWorth = rows.reduce((s, r) => s + r.worth, 0), money = (v: number) => (data?.sol ? usd(v * data.sol) : inSol(v));
  return (
    <div className="page">
      <Banner k="isles" title="Wallets" text="Your dev wallet and the ones you add, with what each holds of your coins. The list stays in this browser."><button type="button" className="btn" onClick={() => setN((k) => k + 1)}><Ico k="refresh" />Read again</button></Banner>
      <form className="addwallets" onSubmit={add}><label className="sr" htmlFor="aw">Wallet addresses</label><textarea id="aw" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste one or several wallet addresses" spellCheck={false} /><button className="btn white" type="submit"><Ico k="plus" />Add</button></form>
      {error && <p className="warn"><Ico k="info" />{error}</p>}
      {!data ? !error && <Bones n={4} /> : (
        <>
          <dl className="tiles three">
            <div><dt>Wallets</dt><dd>{rows.length}</dd><small>{rows.length > 1 ? "Dev wallet included" : "Only your dev wallet so far"}</small></div>
            <div><dt>SOL in them</dt><dd>{inSol(totalSol, 3)}</dd><small>{data.sol ? usd(totalSol * data.sol) : ""}</small></div>
            <div><dt>Your coins in them</dt><dd>{money(totalWorth)}</dd><small>At the price of right now</small></div>
          </dl>
          {data.coins.length > 0 && (
            <section className="sec"><header><h2>Your side of each coin</h2></header>
              <div className="sides">{data.coins.map((c) => { const held = rows.reduce((s, r) => s + (r.coins.find((h) => h.mint === c.mint)?.amount ?? 0), 0); return <div key={c.mint}><Pic src={c.image} name={c.symbol} size={32} /><span className="txt"><b>${c.symbol}</b><small>{c.kind === "dev" ? "Dev coin" : "Project"}</small></span><span className="num"><b>{pct(held / 1e9 * 100, 2)}</b><small>{many(held)} held</small></span></div>; })}</div>
            </section>
          )}
          <section className="sec"><header><h2>Wallet by wallet</h2></header>
            <div className="walletlist">{rows.map((r) => (
              <div key={r.address} className="wallet">
                <div className="head">
                  {r.address === w ? <b>{r.label}</b> : <input aria-label={`Name of ${cut(r.address)}`} value={kept.find((k) => k.address === r.address)?.label ?? ""} maxLength={24} onChange={(e) => save(kept.map((k) => (k.address === r.address ? { ...k, label: e.target.value } : k)))} />}
                  <Copy text={r.address} /><span className="num">{inSol(r.sol, 3)}</span>
                  {r.address !== w && <button type="button" className="iconbtn" aria-label={`Remove ${cut(r.address)}`} onClick={() => save(kept.filter((k) => k.address !== r.address))}><Ico k="trash" /></button>}
                </div>
                {r.coins.length ? <ul>{r.coins.map((h) => { const c = data.coins.find((x) => x.mint === h.mint)!; return <li key={h.mint}><Pic src={c.image} name={c.symbol} size={22} /><span>${c.symbol}</span><b>{many(h.amount)}</b><small>{pct(h.amount / 1e9 * 100, 2)} of the supply{c.priceSol != null ? ` · ${money(h.amount * c.priceSol)}` : ""}</small></li>; })}</ul> : <p className="quiet">{data.coins.length ? "Holds none of your coins." : "You have no coin yet."}</p>}
              </div>
            ))}</div>
          </section>
        </>
      )}
    </div>
  );
}
