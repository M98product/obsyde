"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SceneName } from "@/lib/scenes";
import { Ico } from "./bits";
import { SceneCanvas, calm } from "./scene";

const SLIDES: { k: SceneName; tag: string; t: string; p: string; go: string; to: string }[] = [
  { k: "grove", tag: "For investors", t: "Invest in the dev, not in every launch", p: "One dev coin per dev, paired with every coin they ship next.", go: "See the devs", to: "/leaderboard" },
  { k: "crater", tag: "For devs", t: "Launch yours", p: "Connect X and your wallet, pick a picture, a name and a ticker. It is live on pump.fun.", go: "Launch", to: "/launch" },
  { k: "reef", tag: "Dashboard", t: "All your coins at a glance", p: "Market cap and curve of your dev coin and of each project paired with it.", go: "Open", to: "/dashboard" },
  { k: "isles", tag: "Wallets", t: "Track every wallet", p: "Add the wallets you launch with and see what each one holds of your coins.", go: "Add wallets", to: "/wallets" },
  { k: "mill", tag: "Creator fees", t: "Track every fee", p: "What each coin earned you, and one button to claim it all.", go: "See fees", to: "/fees" },
];
/** The row of scenes: finger, wheel, mouse, dots, arrows and keyboard all move it. */
export function Reel() {
  const ref = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), [stops, setStops] = useState(SLIDES.length);
  const step = () => { const s = ref.current!.children; return (s[1] as HTMLElement).offsetLeft - (s[0] as HTMLElement).offsetLeft; };
  const read = useCallback(() => { const r = ref.current; if (!r) return; const max = r.scrollWidth - r.clientWidth, n = Math.max(1, Math.ceil(max / step() - 0.1) + 1); setStops(n); setAt(max - r.scrollLeft < 8 ? n - 1 : Math.min(n - 1, Math.round(r.scrollLeft / step()))); }, []);
  useEffect(() => { read(); const o = new ResizeObserver(read); o.observe(ref.current!); return () => o.disconnect(); }, [read]);
  const to = (i: number) => ref.current!.scrollTo({ left: i * step(), behavior: calm() ? "auto" : "smooth" });
  const drag = useRef<{ x: number; s: number; moved: boolean } | null>(null);
  return (
    <section className="reelbox" aria-label="What you can do here">
      <div className="reel" ref={ref} tabIndex={0} onScroll={read}
        onKeyDown={(e) => { if (e.target !== e.currentTarget || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); to(Math.max(0, Math.min(stops - 1, at + (e.key === "ArrowRight" ? 1 : -1)))); }}
        onPointerDown={(e) => { if (e.pointerType === "mouse" && !e.button) drag.current = { x: e.clientX, s: ref.current!.scrollLeft, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; if (!d.moved && Math.abs(e.clientX - d.x) > 6) { d.moved = true; ref.current!.dataset.drag = ""; ref.current!.setPointerCapture(e.pointerId); } if (d.moved) ref.current!.scrollLeft = d.s - (e.clientX - d.x); }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (!d?.moved) return; const dx = e.clientX - d.x, i = Math.round(d.s / step()); to(Math.max(0, Math.min(stops - 1, Math.abs(dx) > 60 ? i - Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / step())) : i))); setTimeout(() => { if (ref.current) delete ref.current.dataset.drag; }, 450); }}
        onPointerCancel={() => { drag.current = null; if (ref.current) delete ref.current.dataset.drag; }} onDragStart={(e) => e.preventDefault()}>
        {SLIDES.map((s, i) => { const H = i ? "h2" : "h1"; return <article className="slide" key={s.k}><SceneCanvas k={s.k} /><small>{s.tag}</small><div className="in"><div><H>{s.t}</H><p>{s.p}</p></div><Link className="btn white" href={s.to}>{s.go}</Link></div></article>; })}
      </div>
      {stops > 1 && <div className="reelnav"><div className="dots">{Array.from({ length: stops }, (_, i) => <button key={i} type="button" aria-label={`Go to slide ${i + 1}`} aria-current={i === at || undefined} onClick={() => to(i)} />)}</div><div className="arrows"><button type="button" aria-label="Previous" disabled={!at} onClick={() => to(at - 1)}><Ico k="right" /></button><button type="button" aria-label="Next" disabled={at === stops - 1} onClick={() => to(at + 1)}><Ico k="right" /></button></div></div>}
    </section>
  );
}
