"use client";
import Link from "next/link";
import { use } from "react";
import { ago, plural, pumpUrl, usd } from "@/lib/client";
import type { DevView } from "@/lib/views";
import { useApp, useLive } from "@/components/app";
import { Bar, Bones, Copy, Empty, Ico, Pic } from "@/components/bits";
import { Coin3D, SceneCanvas, tilt } from "@/components/scene";
import { CoinLine, nameOf } from "@/components/devs";

export default function DevPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { me } = useApp(), { data, error } = useLive<{ dev: DevView; rank: number; live: boolean }>(`/api/dev/${encodeURIComponent(id)}`, 20_000);
  if (error && !data) return <div className="page narrow"><Empty title="No dev by this name"><p>{error}</p><Link className="btn" href="/leaderboard">See the leaderboard</Link></Empty></div>;
  if (!data) return <div className="page"><Bones n={6} /></div>;
  const d = data.dev, c = d.coin, mine = me?.wallet === d.wallet, name = nameOf(d);
  return (
    <div className="page dev">
      <div className="land"><SceneCanvas k={(["grove", "crater", "reef", "isles", "mill"] as const)[d.wallet.charCodeAt(5) % 5]} ground={0.86} at={0.72} /></div>
      <header className="devhead">
        <Pic src={d.x?.image ?? c?.image} name={name} size={84} round />
        <div className="txt">
          <h1>{name}</h1>
          <p>{d.x?.name && d.x.name !== d.x.handle ? d.x.name + " · " : ""}{d.t ? `here since ${new Date(d.t).toLocaleDateString("en-US", { month: "long", year: "numeric" })}` : "dev"}{data.rank > 0 && c ? ` · #${data.rank} on the leaderboard` : ""}</p>
          <div className="chips">
            <Copy text={d.wallet} label="Copy the dev wallet" />
            {d.x ? <a className="chip" href={`https://x.com/${d.x.handle}`} target="_blank" rel="noopener noreferrer"><Ico k="x" size={14} />{d.x.id === "official" ? "@" + d.x.handle : "X verified"}<Ico k="out" size={13} /></a> : <span className="chip dim"><Ico k="x" size={14} />X not connected</span>}
            <a className="chip" href={`https://pump.fun/profile/${d.wallet}`} target="_blank" rel="noopener noreferrer">pump.fun profile<Ico k="out" size={13} /></a>
          </div>
        </div>
      </header>

      {c ? (
        <section className="devcoin-card" {...tilt}>
          <div className="left">
            <Coin3D src={c.image} name={c.symbol} size={112} />
            <div className="txt"><small>{c.mint === process.env.NEXT_PUBLIC_CA ? "Official coin of Obsyd" : "Dev coin"}</small><h2>{c.name}</h2><p>${c.symbol} · launched {ago(c.t)}</p><Copy text={c.mint} label="Copy the address of the dev coin" /></div>
          </div>
          <dl className="facts">
            <div><dt>Market cap</dt><dd>{usd(c.mcap)}</dd></div>
            <div><dt>Projects paired with it</dt><dd>{d.projects.length}</dd></div>
            <div><dt>Market cap of its projects</dt><dd>{d.projects.length ? usd(d.paired) : "–"}</dd></div>
            <div><dt>{c.bonded ? "Curve" : "Curve sold"}</dt><dd>{c.bonded ? "Bonded" : <><Bar value={c.progress} /> {Math.round(c.progress * 100)}%</>}</dd></div>
          </dl>
          <div className="buy">
            <a className="btn white wide" href={pumpUrl(c.mint)} target="_blank" rel="noopener noreferrer">Buy ${c.symbol} on pump.fun<Ico k="out" /></a>
            <p className="note">You trade on pump.fun with your own wallet. Obsyd never touches your money. A coin can lose all its value.</p>
          </div>
        </section>
      ) : (
        <section className="firstdev"><div><h3>{mine ? "You have no dev coin yet" : "No dev coin yet"}</h3><p>{mine ? "Create it, and every coin you launch next is paired with it." : `${name} has not created one. You can invest here as soon as they do.`}</p></div>{mine && <Link className="btn white" href="/launch">Create your dev coin</Link>}</section>
      )}

      <section className="sec">
        <header><h2>Projects {c && <span className="sub">paired with ${c.symbol}</span>}</h2>{mine && c && <Link className="more" href="/launch">Launch a project<Ico k="right" size={14} /></Link>}</header>
        {!data.live && <p className="warn"><Ico k="info" />Solana does not answer right now, so market caps are missing.</p>}
        {d.projects.length ? <div className="coinlines">{[...d.projects].sort((a, b) => b.t - a.t).map((p) => <CoinLine key={p.mint} c={p} pair={c?.symbol} />)}</div> : <p className="quiet">{c ? `Nothing shipped against $${c.symbol} yet. ${plural(0, "project")} so far.` : "Projects come after the dev coin."}</p>}
      </section>
    </div>
  );
}
