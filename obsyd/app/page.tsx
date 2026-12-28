"use client";
import Link from "next/link";
import { ago, pumpUrl, usd } from "@/lib/client";
import type { DevView } from "@/lib/views";
import { useLive } from "@/components/app";
import { Bar, Bones, Copy, Ico, Pic } from "@/components/bits";
import { DevTable, nameOf } from "@/components/devs";
import { Pairing } from "@/components/pairing";
import { Reel } from "@/components/reel";
import { Coin3D, tilt } from "@/components/scene";

const STEPS = [
  ["Connect X and your wallet", "X says who you are. Your wallet makes the coin and receives the creator fees."],
  ["Launch your dev coin", "One per dev, on pump.fun, paired with SOL. A picture, a name, a ticker."],
  ["Ship projects", "Every coin you launch next is paired with your dev coin: people buy it with your coin, not with SOL."],
] as const;
const TOOLS = [
  ["/launch", "launch", "Launch", "Your dev coin, then projects", "#ff5f3c", "#ffb13d"], ["/leaderboard", "trophy", "Leaderboard", "Every dev and what they shipped", "#e39a12", "#ffd95c"],
  ["/dashboard", "dash", "Dashboard", "Market cap and curve of each coin", "#1f6fe0", "#54c8ff"], ["/fees", "fees", "Creator fees", "What is waiting, and how to claim it", "#0f9a78", "#5fe8b0"],
  ["/wallets", "wallet", "Wallets", "What each one holds of your coins", "#d0408f", "#ff9ccb"], ["/portfolio", "pie", "Portfolio", "The devs behind the coins you hold", "#6a45e0", "#b79bff"],
] as const;

const CA = process.env.NEXT_PUBLIC_CA ?? "";
/** The coin of the site itself, first on the page. Its address comes from CA.txt, the rest from Solana. */
function OfficialCoin({ dev }: { dev?: DevView }) {
  const c = dev?.coin;
  return (
    <section className="devcoin-card own" aria-label="The official coin of Obsyd" {...tilt}>
      <div className="left"><Coin3D src={c?.image ?? "/logo-coin.svg"} name="Obsyd" size={112} /><div className="txt"><small>Official coin of Obsyd</small><h2>{c?.name ?? "Obsyd"}</h2>{c && <p>${c.symbol} · launched {ago(c.t)}</p>}<Copy text={CA} label="Copy the address of the official coin" /></div></div>
      <dl className="facts"><div><dt>Market cap</dt><dd>{usd(c?.mcap)}</dd></div><div><dt>{c?.bonded ? "Curve" : "Curve sold"}</dt><dd>{!c ? "–" : c.bonded ? "Bonded" : <><Bar value={c.progress} /> {Math.round(c.progress * 100)}%</>}</dd></div></dl>
      <div className="buy"><a className="btn white wide" href={pumpUrl(CA)} target="_blank" rel="noopener noreferrer">Buy on pump.fun<Ico k="out" /></a>{dev && <Link className="btn wide line" href={`/dev/${dev.id}`}>See its page</Link>}<p className="note">A coin can lose all its value.</p></div>
    </section>
  );
}

export default function Home() {
  const { data } = useLive<{ devs: DevView[] }>("/api/devs", 30_000);
  const devs = data?.devs ?? [], top = devs.filter((d) => d.coin).slice(0, 8);
  const fresh = devs.flatMap((d) => [...(d.coin ? [d.coin] : []), ...d.projects].map((c) => ({ c, d }))).sort((a, b) => b.c.t - a.c.t).slice(0, 6);
  return (
    <div className="page home">
      <Reel />
      {CA && <OfficialCoin dev={devs.find((d) => d.coin?.mint === CA)} />}

      <section className="sec">
        <header><h2>Top devs <span className="sub">Ranked by the market cap of their dev coin</span></h2>{devs.length > 0 && <Link className="more" href="/leaderboard">Full leaderboard<Ico k="right" size={14} /></Link>}</header>
        {!data ? <Bones n={5} /> : top.length ? <DevTable devs={top} /> : (
          <div className="firstdev"><div><h3>No dev coin yet</h3><p>The leaderboard fills up as devs launch theirs. The first one is still to be made.</p></div><Link className="btn white" href="/launch">Launch the first dev coin</Link></div>
        )}
      </section>

      <section className="sec">
        <h2>How a dev coin works</h2>
        <div className="howbox"><ol className="steps3">{STEPS.map(([t, p], i) => <li key={t}><i>{i + 1}</i><h3>{t}</h3><p>{p}</p></li>)}</ol><Pairing /></div>
        <p className="aside">For an investor that means one thing to hold. To buy a project, people first buy the dev coin, so each launch a dev ships brings demand to the coin you already own. It works both ways: when a project is sold, the dev coin is sold too.</p>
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
        <h2>Tools</h2>
        <div className="tools">{TOOLS.map(([to, icon, t, p, a, b]) => <Link key={to} href={to} {...tilt}><span className="tile" style={{ background: `linear-gradient(145deg, ${b}, ${a})` }}><Ico k={icon} size={24} /></span><span className="txt"><b>{t}</b><small>{p}</small></span><Ico k="right" /></Link>)}</div>
      </section>
    </div>
  );
}
