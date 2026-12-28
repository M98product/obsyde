"use client";
import Link from "next/link";
import { ago, cut, plural, usd } from "@/lib/client";
import type { CoinView, DevView } from "@/lib/views";
import { Bar, Ico, Pic } from "./bits";

export const nameOf = (d: { x: DevView["x"]; wallet: string }) => (d.x ? "@" + d.x.handle : cut(d.wallet));

/** The devs, one line each: who, their dev coin, what is paired with it. */
export function DevTable({ devs, from = 1 }: { devs: DevView[]; from?: number }) {
  return (
    <div className="table devs" role="table" aria-label="Devs">
      <div className="tr head" role="row"><span role="columnheader">Dev</span><span role="columnheader">Dev coin</span><span role="columnheader" className="num">Market cap</span><span role="columnheader" className="num">Projects</span><span role="columnheader" className="num">Paired with it</span></div>
      {devs.map((d, i) => (
        <Link className="tr" role="row" key={d.wallet} href={`/dev/${d.id}`}>
          <span role="cell" className="who"><i className="rank">{from + i}</i><Pic src={d.x?.image ?? d.coin?.image} name={nameOf(d)} size={36} round /><span className="txt"><b>{nameOf(d)}</b><small>{d.x?.name && d.x.name !== d.x.handle ? d.x.name : cut(d.wallet)}</small></span></span>
          <span role="cell" className="coin">{d.coin ? <><Pic src={d.coin.image} name={d.coin.symbol} size={24} /><b>${d.coin.symbol}</b>{d.coin.mint === process.env.NEXT_PUBLIC_CA && <span className="pairtag">Official</span>}</> : <small>No dev coin yet</small>}</span>
          <span role="cell" className="num" data-label="Market cap">{usd(d.coin?.mcap)}</span>
          <span role="cell" className="num" data-label="Projects">{d.projects.length}{d.bonded ? <small> · {d.bonded} bonded</small> : null}</span>
          <span role="cell" className="num" data-label="Paired with it">{d.projects.length ? usd(d.paired) : "–"}</span>
        </Link>
      ))}
    </div>
  );
}

/** One coin on a line: its picture, what it is paired with, how far along its curve it is. */
export function CoinLine({ c, pair, href }: { c: CoinView; pair?: string | null; href?: string }) {
  const body = (
    <>
      <Pic src={c.image} name={c.symbol} size={40} />
      <span className="txt"><b>{c.name}</b><small>${c.symbol} · {ago(c.t)}</small></span>
      <span className="pairtag">{c.kind === "dev" ? "Dev coin" : <><Ico k="link" size={13} />{pair ? "$" + pair : "paired"}</>}</span>
      <span className="curve">{c.bonded ? <small>Bonded</small> : <><Bar value={c.progress} /><small>{Math.round(c.progress * 100)}% of the curve</small></>}</span>
      <span className="num"><b>{usd(c.mcap)}</b></span>
    </>
  );
  return href ? <Link className="coinline" href={href}>{body}</Link> : <a className="coinline" href={`https://pump.fun/coin/${c.mint}`} target="_blank" rel="noopener noreferrer">{body}</a>;
}
export const count = (d: DevView) => plural(d.projects.length, "project");
