"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useReadContracts } from "wagmi";
import CoinCard from "@/components/CoinCard";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD } from "@/lib/config";
import { useCharities, useCoinMetas, useEthUsd, useLatestCoins } from "@/lib/hooks";
import { fmtEth, fmtUsd, mcapEth } from "@/lib/utils";

type Sort = "new" | "mcap" | "donated" | "volume";

export default function Home() {
  const ethUsd = useEthUsd();
  const { coins, isLoading } = useLatestCoins(120);
  const { charities } = useCharities();
  const metas = useCoinMetas();
  const [sort, setSort] = useState<Sort>("new");
  const [q, setQ] = useState("");

  const totals = useReadContracts({
    contracts: [
      { address: LAUNCHPAD || undefined, abi: launchpadAbi, functionName: "totalDonated" },
      { address: LAUNCHPAD || undefined, abi: launchpadAbi, functionName: "totalVolume" },
      { address: LAUNCHPAD || undefined, abi: launchpadAbi, functionName: "coinsCount" },
    ],
    query: { enabled: !!LAUNCHPAD, refetchInterval: 15_000 },
  });
  const totalDonated = (totals.data?.[0]?.result as bigint | undefined) ?? 0n;
  const totalVolume = (totals.data?.[1]?.result as bigint | undefined) ?? 0n;
  const count = (totals.data?.[2]?.result as bigint | undefined) ?? 0n;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = coins.filter((c) => {
      if (!s) return true;
      const m = metas[c.address.toLowerCase()];
      return (
        c.address.toLowerCase().includes(s) ||
        m?.name.toLowerCase().includes(s) ||
        m?.symbol.toLowerCase().includes(s) ||
        charities[c.charityId]?.name.toLowerCase().includes(s)
      );
    });
    if (sort === "mcap") l = [...l].sort((a, b) => mcapEth(b) - mcapEth(a));
    if (sort === "donated") l = [...l].sort((a, b) => (b.donated > a.donated ? 1 : -1));
    if (sort === "volume") l = [...l].sort((a, b) => (b.volume > a.volume ? 1 : -1));
    return l;
  }, [coins, metas, charities, sort, q]);

  const usd = (v: bigint) => (ethUsd ? fmtUsd((Number(v) / 1e18) * ethUsd) : `${fmtEth(v)} ETH`);

  return (
    <div className="wrap">
      <section className="hero">
        <div>
          <div className="label" style={{ marginBottom: 18 }}>
            Launchpad caritatif · Robinhood Chain
          </div>
          <h1>
            Lance un coin.
            <br />
            Chaque trade <em>donne.</em>
          </h1>
          <p>
            Sur Obsyd, le créateur choisit une association au lancement. À chaque achat ou vente, 0,5 % du montant part
            directement dans son wallet, on-chain et vérifiable par tout le monde.
          </p>
          <div className="cta">
            <Link href="/create" className="btn primary big">
              Créer un coin
            </Link>
            <Link href="/associations" className="btn big ghost">
              Voir les dons
            </Link>
          </div>
        </div>
        <div>
          <div className="split">
            <div>
              <div className="label">Total donné</div>
              <div className="stat-v lime">{usd(totalDonated)}</div>
            </div>
            <div>
              <div className="label">Volume</div>
              <div className="stat-v">{usd(totalVolume)}</div>
            </div>
            <div>
              <div className="label">Coins lancés</div>
              <div className="stat-v">{count.toString()}</div>
            </div>
            <div>
              <div className="label">Associations</div>
              <div className="stat-v">{charities.filter((c) => c.active).length}</div>
            </div>
          </div>
          <div className="panel pad" style={{ marginTop: 12 }}>
            <div className="row">
              <span className="label">1 % de frais par trade</span>
            </div>
            <div className="feebar">
              <div style={{ width: "50%", background: "var(--lime)" }} />
              <div style={{ width: "50%", background: "#2c2c2c" }} />
            </div>
            <div className="row" style={{ marginTop: 10, fontSize: 13 }}>
              <span className="lime">0,5 % → association</span>
              <span className="muted">0,5 % → plateforme</span>
            </div>
          </div>
        </div>
      </section>

      {!LAUNCHPAD ? (
        <div className="panel empty">
          Le contrat n&apos;est pas encore déployé. Rends-toi sur <Link href="/admin" className="lime">/admin</Link>{" "}
          pour le déployer.
        </div>
      ) : (
        <>
          <div className="section-h">
            <h2>Coins</h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", flex: 1, justifyContent: "flex-end" }}>
              <input
                className="search"
                placeholder="Nom, symbole, association, adresse…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <div className="tabs">
                {(
                  [
                    ["new", "Nouveaux"],
                    ["mcap", "Market cap"],
                    ["donated", "Plus de dons"],
                    ["volume", "Volume"],
                  ] as [Sort, string][]
                ).map(([k, l]) => (
                  <button key={k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {isLoading ? (
            <div className="panel empty">Chargement…</div>
          ) : list.length === 0 ? (
            <div className="panel empty">
              {coins.length === 0 ? (
                <>
                  Aucun coin pour l&apos;instant.{" "}
                  <Link href="/create" className="lime">
                    Lance le premier →
                  </Link>
                </>
              ) : (
                "Aucun résultat."
              )}
            </div>
          ) : (
            <div className="grid">
              {list.map((c) => (
                <CoinCard
                  key={c.address}
                  coin={c}
                  meta={metas[c.address.toLowerCase()]}
                  charity={charities[c.charityId]}
                  ethUsd={ethUsd}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
