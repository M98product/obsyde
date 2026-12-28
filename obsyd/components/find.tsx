"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { isAddress, usd } from "@/lib/client";
import type { DevView } from "@/lib/views";
import { useLive } from "./app";
import { Ico, Modal, Pic } from "./bits";
import { nameOf } from "./devs";
/** Finds a dev or a coin from anywhere on the site. */
export function Find({ onClose }: { onClose: () => void }) {
  const router = useRouter(), [q, setQ] = useState(""), { data } = useLive<{ devs: DevView[] }>("/api/devs", 0), k = q.trim().toLowerCase().replace(/^[@$]/, "");
  const hits = (data?.devs ?? []).filter((d) => !k || nameOf(d).toLowerCase().includes(k) || d.wallet.toLowerCase() === k || [d.coin, ...d.projects].some((c) => c && (`${c.name} ${c.symbol}`.toLowerCase().includes(k) || c.mint.toLowerCase() === k))).slice(0, 7);
  const go = (to: string) => { onClose(); router.push(to); };
  return (
    <Modal title="Find a dev" onClose={onClose}>
      <h2>Find a dev</h2>
      <form onSubmit={(e) => { e.preventDefault(); if (hits[0]) go(`/dev/${hits[0].id}`); else if (isAddress(q)) go(`/portfolio?wallet=${q.trim()}`); }}><label className="search"><Ico k="search" /><input ref={(e) => { if (e && !e.dataset.f) { e.dataset.f = "1"; setTimeout(() => e.focus(), 30); } }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="A dev, a ticker or an address" aria-label="A dev, a ticker or an address" spellCheck={false} /></label></form>
      <div className="found">{hits.map((d) => <button key={d.wallet} type="button" onClick={() => go(`/dev/${d.id}`)}><Pic src={d.x?.image ?? d.coin?.image} name={nameOf(d)} size={34} round /><span className="txt"><b>{nameOf(d)}</b><small>{d.coin ? "$" + d.coin.symbol : "No dev coin yet"}</small></span><b>{usd(d.coin?.mcap)}</b></button>)}</div>
      {data && !hits.length && <p className="note">{isAddress(q) ? "No dev at this address. Press Enter to see what this wallet holds." : "Nobody by that name here yet."}</p>}
    </Modal>
  );
}
