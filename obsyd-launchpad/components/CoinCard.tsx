import Link from "next/link";
import type { CoinWithAddr, CoinMeta } from "@/lib/hooks";
import type { Charity } from "@/lib/utils";
import { ago, fmtEth, fmtUsd, mcapEth, progress, short } from "@/lib/utils";

export function Avatar({ src, name, lg }: { src?: string; name?: string; lg?: boolean }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`avatar${lg ? " lg" : ""}`} src={src} alt={name || ""} />;
  }
  return <div className={`avatar${lg ? " lg" : ""}`}>{(name || "?").slice(0, 1).toUpperCase()}</div>;
}

export default function CoinCard({
  coin,
  meta,
  charity,
  ethUsd,
}: {
  coin: CoinWithAddr;
  meta?: CoinMeta;
  charity?: Charity;
  ethUsd: number;
}) {
  const p = progress(coin);
  const mcap = mcapEth(coin);
  return (
    <Link href={`/coin/${coin.address}`} className="panel card">
      <div className="card-top">
        <Avatar src={coin.image} name={meta?.name} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3>
            <b style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {meta?.name || short(coin.address)}
            </b>
            <span>${meta?.symbol || "…"}</span>
          </h3>
          <div className="desc">{coin.description || "Pas de description."}</div>
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <span className={`chip${charity ? "" : " gray"}`}>♥ {charity?.name || "Association"}</span>
      </div>
      <div style={{ marginTop: 12 }}>
        <div className="kv">
          <span>Market cap</span>
          <span>{ethUsd ? fmtUsd(mcap * ethUsd) : `${fmtEth(mcap, 2)} ETH`}</span>
        </div>
        <div className="kv">
          <span>Donné</span>
          <span className="lime">{fmtEth(coin.donated, 5)} ETH</span>
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <div className="bar" style={{ flex: 1 }}>
            <div style={{ width: `${coin.complete ? 100 : p}%` }} />
          </div>
          <span className="mono dim" style={{ fontSize: 12 }}>
            {coin.migrated ? "Uniswap" : coin.complete ? "100%" : `${p.toFixed(1)}%`}
          </span>
        </div>
        <div className="dim mono" style={{ fontSize: 11, marginTop: 8 }}>
          par {short(coin.creator)} · il y a {ago(coin.createdAt)}
        </div>
      </div>
    </Link>
  );
}
