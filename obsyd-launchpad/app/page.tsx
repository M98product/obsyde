"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/CoinCard";
import CharityCard, { CharityLogo } from "@/components/CharityCard";
import { charityMeta } from "@/lib/charities";
import FlowDiagram from "@/components/FlowDiagram";
import { LAUNCHPAD } from "@/lib/config";
import { useCharities, useCoinNames, useEthUsd, useLatestCoins, useShares, useTotals, useTrades } from "@/lib/hooks";
import { ago, eth2usd, fmtEth, fmtUsd, mcapEth, pct, progress, short } from "@/lib/utils";

type Tab = "new" | "trending" | "soon" | "migrated" | "donated" | "mcap";

export default function Home() {
  const router = useRouter();
  const ethUsd = useEthUsd();
  const { coins, isLoading } = useLatestCoins(200);
  const { charities } = useCharities();
  const totals = useTotals();
  const shares = useShares();
  const names = useCoinNames();
  const { trades } = useTrades(undefined, 0, 400_000n);
  const [tab, setTab] = useState<Tab>("new");
  const [q, setQ] = useState("");

  const usd = (v: bigint) => (ethUsd ? fmtUsd(eth2usd(v, ethUsd)) : `${fmtEth(v)} ETH`);
  const usdN = (eth: number) => (ethUsd ? fmtUsd(eth * ethUsd) : `${fmtEth(eth, 2)} ETH`);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = coins.filter(
      (c) =>
        !s ||
        c.address.toLowerCase().includes(s) ||
        c.name.toLowerCase().includes(s) ||
        c.symbol.toLowerCase().includes(s) ||
        charities[c.charityId]?.name.toLowerCase().includes(s)
    );
    if (tab === "trending") {
      const recent = new Map<string, bigint>();
      for (const t of trades) recent.set(t.token.toLowerCase(), (recent.get(t.token.toLowerCase()) ?? 0n) + t.ethAmount);
      l = [...l].sort((a, b) => ((recent.get(b.address.toLowerCase()) ?? 0n) > (recent.get(a.address.toLowerCase()) ?? 0n) ? 1 : -1));
    }
    if (tab === "soon") l = l.filter((c) => !c.complete).sort((a, b) => progress(b) - progress(a));
    if (tab === "migrated") l = l.filter((c) => c.complete);
    if (tab === "donated") l = [...l].sort((a, b) => (b.donated > a.donated ? 1 : -1));
    if (tab === "mcap") l = [...l].sort((a, b) => mcapEth(b) - mcapEth(a));
    return l;
  }, [coins, charities, tab, q, trades]);

  const donationPct = (shares.charityShare / 100).toLocaleString("en-US");

  return (
    <>
      <div className="hero-shell">
        <section className="hero">
          <div className="sky" aria-hidden="true">
            <span className="cloud c1" /><span className="cloud c2" /><span className="cloud c3" /><span className="cloud c4" />
            <img src="/logo.svg" alt="" className="float-heart h1" />
            <img src="/logo.svg" alt="" className="float-heart h2" />
            <img src="/logo.svg" alt="" className="float-heart h3" />
          </div>
          <h1 className="hero-title">
            Every trade
            <br />
            gives back
          </h1>
          <p className="hero-sub">
            Launch a coin on Robinhood Chain and pick a charity. On every buy or sell, {donationPct}% of the fees go to that
            charity, collected on-chain and forwarded in SOL. The rest is yours as creator rewards.
          </p>
          <div className="hero-cta">
            <Link href="/create" className="btn primary">Launch a coin <span className="arrow">↗</span></Link>
            <a href="#board" className="btn glass">See the coins</a>
          </div>
          <dl className="hero-facts">
            <div><dt>Donated</dt><dd>{usd(totals.donated)}</dd></div>
            <div><dt>Volume</dt><dd>{usd(totals.volume)}</dd></div>
            <div><dt>Coins</dt><dd>{totals.count.toString()}</dd></div>
            <div><dt>Charities</dt><dd>{charities.filter((c) => c.active).length}</dd></div>
          </dl>
        </section>
        <Link href="/associations" className="hero-corner">
          <span className="corner-ico">↗</span>
          <span><b>How donations work</b><br /><span className="muted">Charities</span></span>
        </Link>
      </div>

      <section className="how" aria-label="How it works">
        <div>
          <span className="ico" style={{ background: "linear-gradient(135deg, var(--mint), var(--sky))" }}>1</span>
          <h2>Pick a cause</h2>
          <p>Choose a verified charity when you launch. It can&apos;t be changed later, so holders know where the money goes.</p>
        </div>
        <div>
          <span className="ico" style={{ background: "linear-gradient(135deg, var(--sky), var(--violet))" }}>2</span>
          <h2>Trades pay it directly</h2>
          <p>You set a fee between 0.5% and 2%. On every trade, {donationPct}% of it goes to the charity, recorded on-chain.</p>
        </div>
        <div>
          <span className="ico" style={{ background: "linear-gradient(135deg, var(--violet), var(--rose))" }}>3</span>
          <h2>You earn the rest</h2>
          <p>Your share builds up as creator rewards. Claim it any time from the top bar. At ~4.25 ETH the coin moves to Uniswap.</p>
        </div>
      </section>

      {charities.length > 0 && (
        <div className="wrap flow-wrap">
          <div className="flow-head">
            <div>
              <h2 className="board-title" style={{ margin: 0 }}>Causes you can back</h2>
              <p className="lede" style={{ marginTop: "0.3rem" }}>Registered nonprofits listed on Donate.gg. Pick one when you launch a coin: its share of every trade is forwarded to it in SOL.</p>
            </div>
            <Link href="/create" className="btn primary sm">Launch for a cause</Link>
          </div>
          <div className="c-grid">
            {charities.map((c, i) => (c.active ? <CharityCard key={i} c={c} id={i} coins={coins.filter((x) => x.charityId === i).length} ethUsd={ethUsd} /> : null))}
          </div>
        </div>
      )}

      <div className="wrap flow-wrap">
        <div className="flow-head">
          <div>
            <h2 className="board-title" style={{ margin: 0 }}>Where the money goes</h2>
            <p className="lede" style={{ marginTop: "0.3rem" }}>Every trade follows the same path, enforced by the smart contract.</p>
          </div>
          <Link href="/associations" className="btn sm">See the charities</Link>
        </div>
        <div className="panel">
          <FlowDiagram
            charityPct={`${donationPct}%`}
            creatorPct={`${((10_000 - shares.charityShare - shares.platformShare) / 100).toLocaleString("en-US")}%`}
            platformPct={shares.platformShare ? `${(shares.platformShare / 100).toLocaleString("en-US")}%` : undefined}
          />
        </div>
      </div>

      <div className="wrap" id="board">
        {!LAUNCHPAD ? (
          <div className="empty" style={{ marginTop: "3rem" }}>
            The contract isn&apos;t deployed yet. Go to <Link href="/admin" style={{ textDecoration: "underline" }}>/admin</Link> to deploy it.
          </div>
        ) : (
          <>
            <div className="section-h">
              <h2 className="board-title" style={{ margin: 0 }}>The board</h2>
              <input className="search" placeholder="Name, ticker, charity, address…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="tabs" style={{ marginBottom: "0.5rem" }}>
              {(
                [
                  ["new", "New"],
                  ["trending", "Trending"],
                  ["soon", "About to graduate"],
                  ["migrated", "On Uniswap"],
                  ["donated", "Top donations"],
                  ["mcap", "Market cap"],
                ] as [Tab, string][]
              ).map(([k, l]) => (
                <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>

            {isLoading ? (
              <div className="empty">Loading…</div>
            ) : list.length === 0 ? (
              <div className="empty">
                {coins.length === 0 ? <>No coins yet. <Link href="/create" style={{ textDecoration: "underline" }}>Launch the first one</Link>.</> : "No results."}
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="rows">
                  <thead>
                    <tr>
                      <th>Coin</th>
                      <th className="hide-sm">Charity</th>
                      <th className="r">Market cap</th>
                      <th className="r">Donated</th>
                      <th className="r hide-sm">Fee</th>
                      <th className="r">Curve</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((c) => {
                      const p = progress(c);
                      return (
                        <tr key={c.address} className="clickable" onClick={() => router.push(`/coin/${c.address}`)}>
                          <td>
                            <div className="who-cell">
                              <Avatar src={c.meta.image} name={c.name} size="sm" />
                              <div>
                                <div className="name">{c.name || short(c.address)}</div>
                                <div className="sub">${c.symbol} · {ago(c.createdAt)} · {c.trades} trades</div>
                              </div>
                            </div>
                          </td>
                          <td className="hide-sm muted">
                            {charities[c.charityId] && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                                <CharityLogo name={charities[c.charityId].name} id={c.charityId} size={24} />
                                {charityMeta(charities[c.charityId].name, c.charityId).short}
                              </span>
                            )}
                          </td>
                          <td className="r">{usdN(mcapEth(c))}</td>
                          <td className="r up">{usd(c.donated)}</td>
                          <td className="r hide-sm muted">{pct(c.feeBps)}</td>
                          <td className="r" style={{ minWidth: 140 }}>
                            {c.migrated ? (
                              <span className="badge">Uniswap</span>
                            ) : (
                              <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "flex-end" }}>
                                <div className="bar" style={{ width: 80 }}><div style={{ width: `${p}%` }} /></div>
                                <span className="muted" style={{ fontSize: "0.85rem", width: 44 }}>{p.toFixed(0)}%</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="section-h">
              <h2 className="board-title" style={{ margin: 0 }}>Live trades</h2>
              <span className="badge"><span className="dot" />real-time</span>
            </div>
            {trades.length === 0 ? (
              <div className="empty">No recent trades.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="rows">
                  <thead>
                    <tr><th>Trader</th><th>Coin</th><th>Side</th><th className="r">Amount</th><th className="r">When</th></tr>
                  </thead>
                  <tbody>
                    {trades.slice(0, 12).map((t) => (
                      <tr key={t.key} className="clickable" onClick={() => router.push(`/coin/${t.token}`)}>
                        <td className="muted">{short(t.trader)}</td>
                        <td>${names[t.token.toLowerCase()]?.symbol || short(t.token)}</td>
                        <td className={t.isBuy ? "up" : "down"}>{t.isBuy ? "Buy" : "Sell"}</td>
                        <td className="r">{fmtEth(t.ethAmount, 4)} ETH</td>
                        <td className="r muted">{ago(t.timestamp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
