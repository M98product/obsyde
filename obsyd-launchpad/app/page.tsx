"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import CoinCard, { Avatar } from "@/components/CoinCard";
import Tilt from "@/components/Tilt";
import { LAUNCHPAD } from "@/lib/config";
import { useCharities, useCoinNames, useEthUsd, useLatestCoins, useShares, useTotals, useTrades } from "@/lib/hooks";
import { ago, eth2usd, fmtEth, fmtUsd, mcapEth, pct, progress, short } from "@/lib/utils";

const Hero3D = dynamic(() => import("@/components/Hero3D"), { ssr: false });

type Tab = "new" | "trending" | "soon" | "migrated" | "donated" | "mcap";

export default function Home() {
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

  const king = useMemo(
    () => coins.filter((c) => !c.complete).sort((a, b) => progress(b) - progress(a))[0],
    [coins]
  );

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

  const donationPct = (shares.charityShare / 100).toLocaleString("fr-FR");

  return (
    <div className="wrap">
      <section className="hero">
        <div className="fade-in">
          <span className="badge"><span className="dot" />Live sur Robinhood Chain</span>
          <h1 style={{ marginTop: 22 }}>
            Lance un coin.
            <br />
            Chaque trade <em>donne.</em>
          </h1>
          <p>
            Tu choisis tes frais et ton association. Sur chaque achat ou vente, {donationPct} % des frais partent directement
            dans le wallet de l&apos;association, on-chain. Le reste, c&apos;est tes creator rewards.
          </p>
          <div className="cta">
            <Link href="/create" className="btn primary big">Créer un coin →</Link>
            <Link href="/associations" className="btn big">Voir les dons</Link>
          </div>
        </div>
        <div className="hero-3d">
          <Hero3D />
          <div className="panel float-card" style={{ top: "8%", left: "2%" }}>
            <div className="label">Total donné</div>
            <div className="v lime">{usd(totals.donated)}</div>
          </div>
          <div className="panel float-card" style={{ bottom: "12%", right: "0%", animationDelay: "-2s" }}>
            <div className="label">Creator rewards</div>
            <div className="v">{usd(totals.creatorRewards)}</div>
          </div>
          <div className="panel float-card" style={{ bottom: "4%", left: "10%", animationDelay: "-4s" }}>
            <div className="label">Frais → association</div>
            <div className="v">{donationPct} %</div>
          </div>
        </div>
      </section>

      <div className="stats">
        {[
          ["Total donné", usd(totals.donated), `${fmtEth(totals.donated, 5)} ETH`, true],
          ["Volume", usd(totals.volume), `${fmtEth(totals.volume, 3)} ETH`, false],
          ["Coins lancés", totals.count.toString(), `${coins.filter((c) => c.migrated).length} sur Uniswap`, false],
          ["Associations", String(charities.filter((c) => c.active).length), "vérifiées", false],
        ].map(([k, v, s, l]) => (
          <Tilt key={k as string} className="panel stat" max={6}>
            <div className="label">{k}</div>
            <div className={`stat-v${l ? " lime" : ""}`}>{v}</div>
            <div className="stat-s">{s}</div>
          </Tilt>
        ))}
      </div>

      {!LAUNCHPAD ? (
        <div className="panel empty" style={{ marginTop: 40 }}>
          Le contrat n&apos;est pas encore déployé. Rends-toi sur <Link href="/admin" className="lime">/admin</Link> pour le déployer.
        </div>
      ) : (
        <>
          {king && (
            <Link href={`/coin/${king.address}`} className="panel king" style={{ marginTop: 28, display: "grid" }}>
              <Avatar src={king.meta.image} name={king.name} size="lg" />
              <div style={{ minWidth: 0 }}>
                <span className="crown">👑 KING OF THE HILL</span>
                <h3 style={{ fontSize: 24, letterSpacing: "-.03em", marginTop: 8 }}>
                  {king.name} <span className="mono muted" style={{ fontSize: 15 }}>${king.symbol}</span>
                </h3>
                <div className="chips" style={{ marginTop: 8 }}>
                  <span className="chip">♥ {charities[king.charityId]?.name}</span>
                  <span className="chip gray">{pct(king.feeBps)} frais</span>
                  <span className="chip gray">MC {ethUsd ? fmtUsd(mcapEth(king) * ethUsd) : `${fmtEth(mcapEth(king), 2)} ETH`}</span>
                </div>
                <div className="row" style={{ marginTop: 12, maxWidth: 520 }}>
                  <div className="bar" style={{ flex: 1, height: 8 }}><div style={{ width: `${progress(king)}%` }} /></div>
                  <span className="mono lime" style={{ fontSize: 13 }}>{progress(king).toFixed(1)} %</span>
                </div>
              </div>
              <span className="btn primary">Trader →</span>
            </Link>
          )}

          <div className="section-h">
            <h2>Coins</h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", flex: 1, justifyContent: "flex-end" }}>
              <input className="search" placeholder="Nom, symbole, association, adresse…" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="tabs">
                {(
                  [
                    ["new", "Nouveaux"],
                    ["trending", "Tendance"],
                    ["soon", "Bientôt Uniswap"],
                    ["migrated", "Sur Uniswap"],
                    ["donated", "Plus de dons"],
                    ["mcap", "Market cap"],
                  ] as [Tab, string][]
                ).map(([k, l]) => (
                  <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="home-grid">
            <div>
              {isLoading ? (
                <div className="panel empty">Chargement…</div>
              ) : list.length === 0 ? (
                <div className="panel empty">
                  {coins.length === 0 ? (
                    <>Aucun coin pour l&apos;instant. <Link href="/create" className="lime">Lance le premier →</Link></>
                  ) : (
                    "Aucun résultat."
                  )}
                </div>
              ) : (
                <div className="grid">
                  {list.map((c) => (
                    <CoinCard key={c.address} coin={c} charity={charities[c.charityId]} ethUsd={ethUsd} />
                  ))}
                </div>
              )}
            </div>

            <div className="panel" style={{ position: "sticky", top: 120 }}>
              <div className="row pad" style={{ paddingBottom: 12 }}>
                <h3 style={{ fontSize: 16 }}>Live</h3>
                <span className="badge" style={{ padding: "3px 10px 3px 7px", fontSize: 12 }}><span className="dot" />temps réel</span>
              </div>
              <div className="feed">
                {trades.length === 0 && <div className="empty" style={{ padding: 30 }}>Aucun trade récent.</div>}
                {trades.slice(0, 40).map((t) => {
                  const n = names[t.token.toLowerCase()];
                  const c = coins.find((x) => x.address.toLowerCase() === t.token.toLowerCase());
                  return (
                    <Link key={t.key} href={`/coin/${t.token}`} className="feed-item">
                      <Avatar src={c?.meta.image} name={n?.name} size="sm" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div>
                          <span className={t.isBuy ? "lime" : "red"}>{t.isBuy ? "Achat" : "Vente"}</span>{" "}
                          <b>${n?.symbol || "…"}</b>
                        </div>
                        <div className="dim mono" style={{ fontSize: 11 }}>{short(t.trader)} · {ago(t.timestamp)}</div>
                      </div>
                      <span className="mono" style={{ fontSize: 12 }}>{fmtEth(t.ethAmount, 3)} Ξ</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
