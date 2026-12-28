"use client";
import Link from "next/link";
import { ago, usd } from "@/lib/client";
import type { DevView } from "@/lib/views";
import { useApp, useLive } from "@/components/app";
import { Bones, Ico, Pic } from "@/components/bits";
import { DevTable, nameOf } from "@/components/devs";
import { Pairing } from "@/components/pairing";

const STEPS = [
  ["Connect X and your wallet", "X says who you are. Your wallet makes the coin and receives the creator fees."],
  ["Launch your dev coin", "One per dev, on pump.fun, paired with SOL. A picture, a name, a ticker."],
  ["Ship projects", "Every coin you launch next is paired with your dev coin: people buy it with your coin, not with SOL."],
] as const;
const TOOLS = [
  ["/dashboard", "Dashboard", "Your dev coin and every project, with market cap and how far each curve is."],
  ["/fees", "Fees", "What every coin earned you, what is waiting, and one button to claim it."],
  ["/wallets", "Wallets", "Paste the wallets you launch with. See what each one holds of your coins."],
] as const;

export default function Home() {
  const { me } = useApp(), { data } = useLive<{ devs: DevView[] }>("/api/devs", 30_000);
  const devs = data?.devs ?? [], top = devs.filter((d) => d.coin).slice(0, 8);
  const fresh = devs.flatMap((d) => [...(d.coin ? [d.coin] : []), ...d.projects].map((c) => ({ c, d }))).sort((a, b) => b.c.t - a.c.t).slice(0, 6);
  return (
    <div className="page home">
      <section className="hero">
        <div className="say">
          <h1>Invest in the dev, not in every launch.</h1>
          <p className="big">One dev coin per dev, paired with every coin they ship next.</p>
          <div className="acts"><Link className="btn white" href="/leaderboard">See the devs</Link><Link className="btn" href="/launch">{me?.coin ? "Launch a project" : "Launch your dev coin"}</Link></div>
          <p className="fordevs">Devs: connect X, launch yours, track every fee and every wallet.</p>
        </div>
        <Pairing />
      </section>

      <section className="sec">
        <h2>How a dev coin works</h2>
        <ol className="steps3">{STEPS.map(([t, p], i) => <li key={t}><i>{i + 1}</i><h3>{t}</h3><p>{p}</p></li>)}</ol>
        <p className="aside">For an investor that means one thing to hold. To buy a project, people first buy the dev coin, so each launch a dev ships brings demand to the coin you already own. It works both ways: when a project is sold, the dev coin is sold too.</p>
      </section>

      <section className="sec">
        <header><h2>Top devs</h2>{devs.length > 0 && <Link className="more" href="/leaderboard">Full leaderboard<Ico k="right" size={14} /></Link>}</header>
        {!data ? <Bones n={5} /> : top.length ? <DevTable devs={top} /> : (
          <div className="firstdev"><div><h3>No dev coin yet</h3><p>The leaderboard fills up as devs launch theirs. The first one is still to be made.</p></div><Link className="btn white" href="/launch">Launch the first dev coin</Link></div>
        )}
      </section>

      {fresh.length > 0 && (
        <section className="sec">
          <header><h2>Just launched</h2></header>
          <div className="fresh">{fresh.map(({ c, d }) => (
            <Link key={c.mint} href={`/dev/${d.id}`}><Pic src={c.image} name={c.symbol} size={40} /><span className="txt"><b>{c.name}</b><small>{ago(c.t)} by {nameOf(d)}</small></span><span className="end"><b>{usd(c.mcap)}</b><small>{c.kind === "dev" ? "Dev coin" : d.coin ? `Paired with $${d.coin.symbol}` : "Project"}</small></span></Link>
          ))}</div>
        </section>
      )}

      <section className="sec">
        <h2>For devs, after the launch</h2>
        <div className="tools">{TOOLS.map(([to, t, p]) => <Link key={to} href={to}><h3>{t}</h3><p>{p}</p><span className="go">Open {t.toLowerCase()}<Ico k="right" size={14} /></span></Link>)}</div>
      </section>
    </div>
  );
}
