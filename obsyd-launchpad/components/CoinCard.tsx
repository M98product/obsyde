"use client";
import Link from "next/link";
import { useState } from "react";
import type { CoinFull } from "@/lib/hooks";
import type { Charity } from "@/lib/utils";
import { ago, eth2usd, fmtEth, fmtUsd, link, mcapEth, pct, progress, short } from "@/lib/utils";
import Tilt from "./Tilt";

export function Avatar({ src, name, size }: { src?: string; name?: string; size?: "lg" | "sm" }) {
  const cls = `avatar${size ? " " + size : ""}`;
  const [broken, setBroken] = useState("");
  if (src && broken !== src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={cls} src={src} alt="" onError={() => setBroken(src)} />;
  }
  return <div className={cls}>{(name || "?").slice(0, 1).toUpperCase()}</div>;
}

export function Socials({ twitter, telegram, website }: { twitter?: string; telegram?: string; website?: string }) {
  if (!twitter && !telegram && !website) return null;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  return (
    <div className="socials">
      {twitter && <a className="soc" href={link(twitter, "twitter")} target="_blank" rel="noreferrer" onClick={stop} title="X / Twitter">𝕏</a>}
      {telegram && <a className="soc" href={link(telegram, "telegram")} target="_blank" rel="noreferrer" onClick={stop} title="Telegram">✈</a>}
      {website && <a className="soc" href={link(website, "website")} target="_blank" rel="noreferrer" onClick={stop} title="Site web">◎</a>}
    </div>
  );
}

export default function CoinCard({ coin, charity, ethUsd }: { coin: CoinFull; charity?: Charity; ethUsd: number }) {
  const p = progress(coin);
  const mcap = mcapEth(coin);
  const hot = p >= 70 && !coin.complete;
  return (
    <Tilt className="panel">
      <Link href={`/coin/${coin.address}`} className="card">
        <div className="card-top pop">
          <Avatar src={coin.meta.image} name={coin.name} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3>
              <b style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{coin.name || short(coin.address)}</b>
              <span>${coin.symbol || "…"}</span>
            </h3>
            <div className="desc">{coin.meta.description || "Pas de description."}</div>
          </div>
        </div>
        <div className="chips" style={{ marginTop: 12 }}>
          <span className={`chip${charity ? "" : " gray"}`}>♥ {charity?.name || "Association"}</span>
          <span className="chip gray">{pct(coin.feeBps)} frais</span>
          {hot && <span className="chip hot">🔥 Bientôt Uniswap</span>}
          {coin.migrated && <span className="chip">Uniswap ✓</span>}
          {coin.complete && !coin.migrated && <span className="chip hot">Prêt pour Uniswap</span>}
        </div>
        <div style={{ marginTop: 12 }}>
          <div className="kv">
            <span>Market cap</span>
            <span>{ethUsd ? fmtUsd(mcap * ethUsd) : `${fmtEth(mcap, 2)} ETH`}</span>
          </div>
          <div className="kv">
            <span>Donné</span>
            <span className="lime">{ethUsd ? fmtUsd(eth2usd(coin.donated, ethUsd)) : `${fmtEth(coin.donated, 5)} ETH`}</span>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <div className="bar" style={{ flex: 1 }}><div style={{ width: `${p}%` }} /></div>
            <span className="mono dim" style={{ fontSize: 12 }}>{p.toFixed(1)}%</span>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <span className="dim mono" style={{ fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {short(coin.creator)} · {ago(coin.createdAt)} · {coin.trades} trades
            </span>
            <Socials twitter={coin.meta.twitter} telegram={coin.meta.telegram} website={coin.meta.website} />
          </div>
        </div>
      </Link>
    </Tilt>
  );
}
