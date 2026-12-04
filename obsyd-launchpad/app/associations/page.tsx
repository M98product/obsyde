"use client";
import { formatEther } from "viem";
import { useCharities, useEthUsd, useLatestCoins } from "@/lib/hooks";
import Tilt from "@/components/Tilt";
import { explorer, LAUNCHPAD } from "@/lib/config";
import { fmtEth, fmtUsd, short } from "@/lib/utils";

export default function AssociationsPage() {
  const { charities, isLoading } = useCharities();
  const { coins } = useLatestCoins(500);
  const ethUsd = useEthUsd();
  const list = charities
    .map((c, id) => ({ ...c, id, coins: coins.filter((x) => x.charityId === id).length }))
    .sort((a, b) => (b.donated > a.donated ? 1 : -1));
  const total = charities.reduce((s, c) => s + c.donated, 0n);

  return (
    <div className="wrap" style={{ paddingTop: 44 }}>
      <div className="label">Transparence</div>
      <h1 className="h-title" style={{ margin: "12px 0 10px" }}>Associations</h1>
      <p className="muted" style={{ maxWidth: 640, lineHeight: 1.55 }}>
        Les dons sont envoyés par le smart contract directement dans le wallet de chaque association, à chaque trade.
        Personne ne touche l&apos;argent entre les deux : tout est vérifiable sur l&apos;explorateur.
      </p>
      <div className="panel pad" style={{ marginTop: 24, display: "flex", gap: 40, flexWrap: "wrap" }}>
        <div>
          <div className="label">Total reversé</div>
          <div className="stat-v lime">{fmtEth(total, 5)} ETH</div>
          {ethUsd > 0 && <div className="muted mono" style={{ fontSize: 13, marginTop: 4 }}>≈ {fmtUsd(Number(formatEther(total)) * ethUsd)}</div>}
        </div>
        {LAUNCHPAD && (
          <div>
            <div className="label">Contrat</div>
            <a className="stat-v" style={{ fontSize: 18, display: "block" }} href={explorer(`address/${LAUNCHPAD}`)} target="_blank" rel="noreferrer">
              {short(LAUNCHPAD)} ↗
            </a>
          </div>
        )}
      </div>

      <div className="grid" style={{ marginTop: 16 }}>
        {isLoading && <div className="panel empty">Chargement…</div>}
        {!isLoading && list.length === 0 && <div className="panel empty">Aucune association pour l&apos;instant.</div>}
        {list.map((c) => (
          <Tilt key={c.id} className="panel pad" max={7}>
            <div className="row">
              <h3 style={{ fontSize: 18 }}>{c.name}</h3>
              {!c.active && <span className="chip gray">Inactive</span>}
            </div>
            {c.website && (
              <a className="muted" style={{ fontSize: 13 }} href={c.website} target="_blank" rel="noreferrer">
                {c.website.replace(/^https?:\/\//, "")} ↗
              </a>
            )}
            <div style={{ marginTop: 14 }}>
              <div className="kv"><span>Reçu</span><span className="lime">{fmtEth(c.donated, 6)} ETH</span></div>
              {ethUsd > 0 && <div className="kv"><span>≈</span><span>{fmtUsd(Number(formatEther(c.donated)) * ethUsd)}</span></div>}
              <div className="kv"><span>Coins qui la soutiennent</span><span>{c.coins}</span></div>
              <div className="kv">
                <span>Wallet</span>
                <span><a href={explorer(`address/${c.wallet}`)} target="_blank" rel="noreferrer">{short(c.wallet)} ↗</a></span>
              </div>
            </div>
          </Tilt>
        ))}
      </div>
    </div>
  );
}
