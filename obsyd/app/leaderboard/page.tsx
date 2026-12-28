"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { DevView } from "@/lib/views";
import { useLive } from "@/components/app";
import { Banner } from "@/components/scene";
import { Bones, Empty, Ico } from "@/components/bits";
import { DevTable } from "@/components/devs";

const SORTS = [["mcap", "Dev coin market cap"], ["projects", "Most projects"], ["paired", "Most paired with it"], ["new", "Newest"]] as const;
export default function Leaderboard() {
  const { data, error } = useLive<{ devs: DevView[]; live: boolean }>("/api/devs", 20_000), [q, setQ] = useState(""), [sort, setSort] = useState<string>("mcap");
  const list = useMemo(() => {
    const k = q.trim().toLowerCase().replace(/^[@$]/, "");
    const l = (data?.devs ?? []).filter((d) => !k || d.wallet.toLowerCase() === k || d.x?.handle.toLowerCase().includes(k) || d.x?.name.toLowerCase().includes(k) || [d.coin, ...d.projects].some((c) => c && (c.symbol.toLowerCase().includes(k) || c.name.toLowerCase().includes(k) || c.mint.toLowerCase() === k)));
    const by: Record<string, (d: DevView) => number> = { mcap: (d) => d.coin?.mcap ?? -1, projects: (d) => d.projects.length, paired: (d) => d.paired ?? -1, new: (d) => d.t };
    return [...l].sort((a, b) => by[sort](b) - by[sort](a));
  }, [data, q, sort]);
  return (
    <div className="page">
      <Banner k="grove" title="Leaderboard" text="Every dev with a coin here, and what they shipped against it." />
      <div className="filters">
        <label className="search"><Ico k="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a dev, a ticker or an address" aria-label="Search a dev, a ticker or an address" spellCheck={false} /></label>
        <label className="pick">Sort by<select value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      </div>
      {data && !data.live && <p className="warn"><Ico k="info" />Solana does not answer right now, so market caps are missing. The list itself is complete.</p>}
      {!data ? (error ? <p className="warn"><Ico k="info" />{error}</p> : <Bones n={7} />) : list.length ? <DevTable devs={list} /> : data.devs.length ? <Empty title="Nobody by that name"><p>Try a ticker, an X handle, or the full address of a wallet or a coin.</p></Empty> : (
        <Empty title="No dev coin yet"><p>The first dev to launch one opens the leaderboard.</p><Link className="btn white" href="/launch">Launch your dev coin</Link></Empty>
      )}
    </div>
  );
}
