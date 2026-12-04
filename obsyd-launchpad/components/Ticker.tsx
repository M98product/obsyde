"use client";
import Link from "next/link";
import { LAUNCHPAD } from "@/lib/config";
import { useCoinNames, useTrades } from "@/lib/hooks";
import { fmtEth, short } from "@/lib/utils";

/** Bandeau défilant des derniers trades et dons. */
export default function Ticker() {
  const names = useCoinNames();
  const { trades } = useTrades(undefined, 0, 400_000n);
  if (!LAUNCHPAD) return null;
  const items = trades.slice(0, 30);
  return (
    <div className="ticker">
      {items.length === 0 ? (
        <span className="dim mono" style={{ fontSize: 12, paddingLeft: 22 }}>
          ♥ Chaque trade sur Obsyd finance une association — en direct sur Robinhood Chain
        </span>
      ) : (
        <div className="ticker-track">
          {[...items, ...items].map((t, i) => {
            const n = names[t.token.toLowerCase()];
            return (
              <Link key={t.key + i} href={`/coin/${t.token}`} className="ticker-item">
                <span className="lime">♥</span>
                <span>{short(t.trader)}</span>
                <span className={t.isBuy ? "lime" : "red"}>{t.isBuy ? "a acheté" : "a vendu"}</span>
                <b>{fmtEth(t.ethAmount, 3)} ETH</b>
                <span>de</span>
                <b>${n?.symbol || short(t.token)}</b>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
