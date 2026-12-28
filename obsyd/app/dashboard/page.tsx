"use client";
import Link from "next/link";
import { sol as inSol, usd } from "@/lib/client";
import type { DevView } from "@/lib/views";
import { NeedWallet, useApp, useLive } from "@/components/app";
import { Banner } from "@/components/scene";
import { Bones, Ico } from "@/components/bits";
import { CoinLine } from "@/components/devs";

export default function Dashboard() {
  const { me, ready } = useApp(), w = me?.wallet ?? null;
  const { data } = useLive<{ dev: DevView; rank: number; live: boolean; sol: number | null }>(w ? `/api/dev/${w}` : null, 20_000), { data: fees } = useLive<{ total: number; sol: number | null }>(w ? "/api/fees" : null, 30_000);
  if (ready && !w) return <NeedWallet title="Your dashboard" text="Connect the wallet you launch with to see your dev coin, every project paired with it, and how each one is doing." />;
  if (!data) return <div className="page"><Bones n={6} /></div>;
  const d = data.dev, c = d.coin, all = [...(c ? [c] : []), ...d.projects];
  return (
    <div className="page">
      <Banner k="reef" title="Dashboard" text={c ? `$${c.symbol} and everything paired with it.` : "Your coins will show up here."}><Link className="btn white" href="/launch">{c ? "Launch a project" : "Create your dev coin"}</Link></Banner>
      {!data.live && <p className="warn"><Ico k="info" />Solana does not answer right now, so market caps are missing.</p>}
      <dl className="tiles">
        <div><dt>Dev coin market cap</dt><dd>{usd(c?.mcap)}</dd><small>{c ? (c.bonded ? "Bonded" : `${Math.round(c.progress * 100)}% of its curve sold`) : "No dev coin yet"}</small></div>
        <div><dt>Projects</dt><dd>{d.projects.length}</dd><small>{d.projects.filter((p) => p.bonded).length} bonded</small></div>
        <div><dt>Paired with your coin</dt><dd>{d.projects.length ? usd(d.paired) : "–"}</dd><small>Market cap of your projects</small></div>
        <div><dt>Fees waiting</dt><dd>{fees ? (fees.sol ? usd(fees.total * fees.sol) : inSol(fees.total)) : "–"}</dd><small><Link href="/fees">{fees && fees.total > 0 ? `${inSol(fees.total)} to claim` : "See your fees"}</Link></small></div>
      </dl>
      <section className="sec">
        <header><h2>Your coins</h2>{d.total > 0 && <Link className="more" href={`/dev/${d.id}`}>Your public page<Ico k="right" size={14} /></Link>}</header>
        {all.length ? <div className="coinlines">{all.map((x) => <CoinLine key={x.mint} c={x} pair={c?.symbol} />)}</div> : <div className="firstdev"><div><h3>Nothing launched yet</h3><p>Your dev coin comes first. Every coin after it is paired with it.</p></div><Link className="btn white" href="/launch">Create your dev coin</Link></div>}
      </section>
    </div>
  );
}
