"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Told, ask, cut, many, pct, pumpUrl, shrink, signTxs, sol as inSol, usd } from "@/lib/client";
import { useApp, useLive } from "@/components/app";
import { Copy, Ico, Modal, Pic } from "@/components/bits";
import { Coin3D, SceneCanvas } from "@/components/scene";
import { sfx } from "@/lib/sound";

type Draft = { name: string; symbol: string; image: string; text: string; x: string; web: string };
type Quote = { ticket: string; tx: string; mint: string; kind: "dev" | "project"; name: string; symbol: string; image: string | null; pair: { symbol: string; mint: string } | null; feeBps: number; holders: boolean; cost: { make: number; fee: number; total: number } };
type Opts = { ok: boolean; pairs: boolean; ownFee: boolean; maxFeeBps: number; holders: boolean; feeChoice: [number, number] };
const BLANK: Draft = { name: "", symbol: "", image: "", text: "", x: "", web: "" };
const KEPT = "obsyd.draft";

export default function Launch() {
  const { me, ready, connect, connectX, refresh, toast } = useApp(), { data: opts } = useLive<Opts>("/api/launch/options", 0), { data: price } = useLive<{ price: number | null }>("/api/sol", 60_000);
  const [tab, setTab] = useState<"dev" | "project">("dev"), [drafts, setDrafts] = useState<{ dev: Draft; project: Draft }>({ dev: BLANK, project: BLANK });
  const [more, setMore] = useState(false), [fee, setFee] = useState(100), [give, setGive] = useState<"me" | "holders">("me"), [busy, setBusy] = useState(false), [error, setError] = useState<{ text: string; field?: string } | null>(null);
  const [deal, setDeal] = useState<{ meta: string; q: Quote } | null>(null), [linking, setLinking] = useState(false), file = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  // what was typed survives the trip to X and back
  useEffect(() => { try { const d = JSON.parse(sessionStorage.getItem(KEPT) ?? "null"); if (d?.dev && d?.project) setDrafts(d); } catch {} }, []);
  useEffect(() => { try { sessionStorage.setItem(KEPT, JSON.stringify(drafts)); } catch {} }, [drafts]);
  useEffect(() => { if (me) setTab(me.coin ? "project" : "dev"); }, [me?.coin?.mint]); // eslint-disable-line react-hooks/exhaustive-deps

  const kind = me?.coin ? tab : "dev", d = drafts[kind], set = (k: keyof Draft, v: string) => { setDrafts((all) => ({ ...all, [kind]: { ...all[kind], [k]: v } })); setError(null); };
  const step = !me?.wallet ? "wallet" : kind === "dev" && me.coin ? "have" : kind === "dev" && me.xOn && !me.x ? "x" : "form";
  const take = useCallback(async (f?: File | null) => { if (!f) return; try { const image = await shrink(f); setDrafts((all) => ({ ...all, [kind]: { ...all[kind], image } })); setError(null); } catch (e) { toast((e as Error).message, true); } }, [kind, toast]);
  useEffect(() => { const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); take(f); } }; document.addEventListener("paste", paste); return () => document.removeEventListener("paste", paste); }, [take]);

  const extra = () => (kind === "project" ? { feeBps: opts?.ownFee ? fee : undefined, holders: give === "holders" && !!opts?.holders } : {});
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    if (step === "wallet") return connect(kind === "dev" ? "This wallet makes your dev coin, and your creator fees go to it." : undefined);
    if (step === "x") return connectX(); if (step !== "form") return;
    const miss = !d.image ? ["image", "Add a picture first."] : !d.name.trim() ? ["name", "Give it a name."] : !d.symbol.trim() ? ["symbol", "Give it a ticker."] : null;
    if (miss) return setError({ field: miss[0], text: miss[1] });
    setBusy(true); setError(null);
    try {
      const { meta } = await ask("/api/launch/meta", { kind, name: d.name, symbol: d.symbol, image: d.image, text: d.text, x: d.x, web: d.web });
      const q = await ask<Quote>("/api/launch/prepare", { meta, ...extra() }); setDeal({ meta, q });
    } catch (err) { const t = err as Told; if (t.more?.need === "wallet") connect(); setError({ text: t.message, field: t.more?.field }); if (["text", "x", "web"].includes(t.more?.field)) setMore(true); }
    finally { setBusy(false); }
  }
  const done = () => { setDrafts((all) => ({ ...all, [kind]: BLANK })); refresh(); };

  if (!ready) return <div className="page launch"><div className="card wait" /></div>;
  return (
    <div className="page launch" onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}>
      <div className="land tall"><SceneCanvas k="crater" ground={0.5} at={0.82} /></div>
      <div className="card">
        {me?.coin && (
          <div className="seg" role="tablist" aria-label="What you launch">
            {(["dev", "project"] as const).map((k) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => { setTab(k); setError(null); }}>{k === "dev" ? "Dev coin" : "Project"}</button>)}
          </div>
        )}
        {step === "have" ? (
          <div className="have">
            <h1>Your dev coin</h1><p className="lead">Every coin you launch next is paired with it.</p>
            <Coin3D src={me!.coin!.image} name={me!.coin!.symbol} size={132} />
            <div className="names"><b>{me!.coin!.name}</b><span>${me!.coin!.symbol}</span></div>
            <button type="button" className="btn white wide" onClick={() => setTab("project")}>Launch a project</button>
            <div className="pairbtn"><Copy text={me!.coin!.mint} label="Copy the address of your dev coin" /><a className="chip" href={pumpUrl(me!.coin!.mint)} target="_blank" rel="noopener noreferrer">pump.fun<Ico k="out" size={13} /></a></div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate autoComplete="off">
            <h1>{kind === "dev" ? "Create your dev coin" : "Launch a project"}</h1>
            <p className="lead">{kind === "dev" ? "One per dev. Every coin you launch next is paired with it." : <>It is paired with your <b>${me!.coin!.symbol}</b>: people buy it with ${me!.coin!.symbol}, not with SOL.</>}</p>
            <button type="button" className={"drop" + (d.image ? " set" : "") + (over ? " over" : "") + (error?.field === "image" ? " err" : "")} onClick={() => file.current?.click()} aria-label={d.image ? "Change the picture of the coin" : "Choose a picture for the coin"}>
              {d.image ? <img src={d.image} alt="" /> : <><Ico k="image" size={26} /><b>Picture</b><small>Click, drop or paste</small></>}
            </button>
            <input ref={file} className="sr" type="file" accept="image/*" tabIndex={-1} onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
            <label className={"field" + (error?.field === "name" ? " err" : "")}><span>Name</span><input value={d.name} maxLength={32} onChange={(e) => set("name", e.target.value)} placeholder={kind === "dev" ? "Your name as a dev" : "Name of the project"} /></label>
            <label className={"field" + (error?.field === "symbol" ? " err" : "")}><span>Ticker</span><div className="lead-in"><b>$</b><input value={d.symbol} maxLength={13} onChange={(e) => set("symbol", e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())} placeholder="TICKER" spellCheck={false} /></div></label>
            {kind === "project" && (
              <>
                <button type="button" className="fold" aria-expanded={more} onClick={() => setMore((v) => !v)}>Options<Ico k="down" size={14} /></button>
                {more && (
                  <div className="opts">
                    <label className="field"><span>What it is, in one line</span><input value={d.text} maxLength={280} onChange={(e) => set("text", e.target.value)} /></label>
                    <div className="two"><label className="field"><span>Its X</span><input value={d.x} maxLength={80} onChange={(e) => set("x", e.target.value)} placeholder="https://x.com/…" /></label><label className="field"><span>Its website</span><input value={d.web} maxLength={80} onChange={(e) => set("web", e.target.value)} placeholder="https://…" /></label></div>
                    {opts?.ownFee && <label className="range"><span>Creator fee<b>{(fee / 100).toFixed(2)}%</b></span><input type="range" min={opts.feeChoice[0]} max={opts.maxFeeBps} step={5} value={Math.min(fee, opts.maxFeeBps)} onChange={(e) => setFee(+e.target.value)} /><small>Of each trade, on top of pump.fun’s own fee. Set for good.</small></label>}
                    {opts?.holders && <div className="seg small" role="radiogroup" aria-label="Who gets the creator fee">{(["me", "holders"] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={give === k} onClick={() => setGive(k)}>{k === "me" ? "Fee for you" : "Fee for its holders"}</button>)}</div>}
                  </div>
                )}
              </>
            )}
            {error && <p className="oops" role="alert">{error.text}</p>}
            {opts && opts.ok && !opts.pairs && kind === "project" && <p className="warn"><Ico k="info" />pump.fun has switched off coins paired with coins for now.</p>}
            <button className="btn white wide" type="submit" disabled={busy}>{busy ? "Working it out…" : step === "wallet" ? <><Ico k="wallet" />Connect wallet</> : step === "x" ? <><Ico k="x" />Continue with X</> : kind === "dev" ? "Create my dev coin" : "Launch it"}</button>
            {kind === "dev" && (
              <ul className="needs">
                <li className={me?.wallet ? "ok" : ""}><Ico k={me?.wallet ? "check" : "wallet"} size={14} />{me?.wallet ? cut(me.wallet) : "Wallet"}</li>
                {me?.xOn ? <li className={me.x ? "ok" : ""}><Ico k={me.x ? "check" : "x"} size={14} />{me.x ? "@" + me.x.handle : "X account"}</li> : <li className="off"><Ico k="x" size={14} />X sign-in not switched on yet</li>}
              </ul>
            )}
          </form>
        )}
      </div>
      {me?.wallet && <p className="under">{linking ? null : <>Already created {me.coin ? "a coin paired with your dev coin" : "your coin on pump.fun"}? <button type="button" className="textbtn" onClick={() => setLinking(true)}>Link it here</button></>}</p>}
      {linking && <LinkCoin onClose={() => setLinking(false)} />}
      {deal && me?.wallet && <Deal start={deal} wallet={me.wallet} usd={price?.price ?? null} extra={extra()} onClose={() => setDeal(null)} onDone={done} next={() => { setDeal(null); setTab("project"); }} />}
    </div>
  );
}

/** A coin made elsewhere by this wallet: Solana says who created it and what it is paired with. */
function LinkCoin({ onClose }: { onClose: () => void }) {
  const { setMe, toast } = useApp(), [mint, setMint] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setError(""); try { const r = await ask("/api/link", { mint: mint.trim() }); setMe(r.me); toast(`$${r.coin.symbol} linked`); onClose(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); } };
  return (
    <Modal title="Link a coin" onClose={onClose}>
      <h2>Link a coin you created</h2><p className="lead">Paste its address. It is linked if Solana says this wallet created it: a coin paired with SOL becomes your dev coin, a coin paired with your dev coin becomes one of its projects.</p>
      <form onSubmit={go}><label className="field"><span>Address of the coin</span><input value={mint} onChange={(e) => setMint(e.target.value)} placeholder="…pump" spellCheck={false} autoFocus /></label>{error && <p className="oops" role="alert">{error}</p>}<button className="btn white wide" disabled={busy || !mint.trim()}>{busy ? "Reading Solana…" : "Link it"}</button></form>
    </Modal>
  );
}

const STEPS = [["sign", "Sign it in your wallet"], ["send", "Sent to Solana"], ["live", "Live on pump.fun"]] as const;
/** The last window before a coin exists: what it costs to the last line, then the signature. Once it is live, an optional first buy. */
function Deal({ start, wallet, usd: price, extra, onClose, onDone, next }: { start: { meta: string; q: Quote }; wallet: string; usd: number | null; extra: Record<string, unknown>; onClose: () => void; onDone: () => void; next: () => void }) {
  const [q, setQ] = useState(start.q), [at, setAt] = useState<null | "sign" | "send" | "live">(null), [error, setError] = useState<{ text: string; again?: boolean; sig?: string } | null>(null), [born, setBorn] = useState<string | null>(null);
  const dev = q.kind === "dev", tick = "$" + q.symbol;
  async function wait(ticket: string, sig: string) {
    for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 3000)); const s = await ask("/api/launch/status", { ticket, sig }).catch(() => null); if (!s || s.pending) continue; if (s.failed) throw new Told(s.error, 409, { again: s.late }); return s; }
    throw new Told("Solana has not said yet whether it went through. Look at your wallet before you try again.", 0, { unsure: true, sig });
  }
  async function go() {
    const fresh = !!error?.again; setError(null); setAt("sign");
    try {
      let cur = q; if (fresh) { cur = await ask<Quote>("/api/launch/prepare", { meta: start.meta, ...extra }); setQ(cur); }
      const [signed] = await signTxs(wallet, [cur.tx]); setAt("send");
      let r = await ask("/api/launch/send", { ticket: cur.ticket, tx: signed }); setAt("live");
      if (r.pending) r = await wait(cur.ticket, r.sig);
      if (r.failed) throw new Told(r.error, 409, { again: r.late });
      setBorn(r.mint ?? cur.mint); setAt(null); sfx("live"); onDone();
    } catch (e) { const t = e as Told; setAt(null); setError({ text: t.message, again: !!(t.more?.again || t.more?.over), sig: t.more?.unsure ? t.more.sig : undefined }); }
  }
  const post = `https://x.com/intent/post?${new URLSearchParams({ text: dev ? `My dev coin ${tick} is live on @Obsydb.\n\nEvery coin I launch next is paired with it.\n\n` : `${tick} is live, paired with my dev coin $${q.pair?.symbol} on @Obsydb.\n\n`, url: pumpUrl(born ?? q.mint) })}`;

  return (
    <Modal title={born ? `${tick} is live` : `Create ${tick}`} onClose={at ? () => {} : onClose}>
      {born ? (
        <div className="born">
          <Coin3D src={q.image} name={q.symbol} size={116} /><h2>{tick} is live</h2>
          <p className="lead">{dev ? "Your dev coin is on pump.fun. Every project you launch next is paired with it." : `It is on pump.fun, and it trades with $${q.pair?.symbol}.`}</p>
          <Copy text={born} label="Copy the address of the coin" />
          <FirstBuy mint={born} wallet={wallet} tick={tick} unit={dev ? "SOL" : "$" + q.pair!.symbol} dev={dev} />
          <a className="btn white wide" href={pumpUrl(born)} target="_blank" rel="noopener noreferrer">See it on pump.fun<Ico k="out" /></a>
          <div className="pairbtn"><a className="btn" href={post} target="_blank" rel="noopener noreferrer"><Ico k="x" />Post it</a>{dev ? <button type="button" className="btn" onClick={next}>Launch a project</button> : <Link className="btn" href="/dashboard" onClick={onClose}>Your dashboard</Link>}</div>
        </div>
      ) : (
        <>
          <header className="coinhead"><Pic src={q.image} name={q.symbol} size={56} /><div><h2>{q.name}</h2><p>{tick}</p></div></header>
          <dl className="lines">
            <div><dt>Paired with</dt><dd>{dev ? "SOL" : `$${q.pair!.symbol}`}, for good</dd></div>
            <div><dt>{q.holders ? "Its holders earn" : "Your creator fee"}</dt><dd>{q.feeBps ? `${(q.feeBps / 100).toFixed(2)}% of each trade` : "pump.fun’s schedule"}{!dev && !q.holders ? `, paid in $${q.pair!.symbol}` : ""}</dd></div>
          </dl>
          <dl className="lines bill">
            <div><dt>Creating the coin</dt><dd>{inSol(q.cost.make)}</dd></div>
            <div><dt>Network fee</dt><dd>{inSol(q.cost.fee, 6)}</dd></div>
            <div className="sum"><dt>Your wallet pays</dt><dd>{inSol(q.cost.total)}{price ? <small>{usd(q.cost.total * price)}</small> : null}</dd></div>
          </dl>
          {at ? (
            <ol className="progress">{STEPS.map(([k, t], i) => { const n = STEPS.findIndex(([x]) => x === at); return <li key={k} className={i < n ? "ok" : i === n ? "run" : ""}><i>{i < n ? <Ico k="check" size={13} /> : null}</i>{t}</li>; })}</ol>
          ) : (
            <>
              {error && <p className="oops" role="alert">{error.text}</p>}
              {error?.sig ? <a className="btn wide" href={`https://solscan.io/tx/${error.sig}`} target="_blank" rel="noopener noreferrer">See the transaction<Ico k="out" /></a> : <button type="button" className="btn white wide" onClick={go}>{error ? (error.again ? "Sign again" : "Try again") : `Create ${tick}`}</button>}
              <p className="note">This is real: {tick} is made on pump.fun, for good. Obsyd takes nothing on top. You can buy some right after it is live. A coin can lose all its value.</p>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

type BuyQuote = { tx: string; coins: number; share: number; paid: number; total: number };
/** Right after the launch: the dev buys some of the new coin, in a transaction of its own. */
function FirstBuy({ mint, wallet, tick, unit, dev }: { mint: string; wallet: string; tick: string; unit: string; dev: boolean }) {
  const { toast } = useApp(), [amount, setAmount] = useState(""), [quote, setQuote] = useState<BuyQuote | null>(null), [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null), [busy, setBusy] = useState(false), [done, setDone] = useState<string | null>(null);
  const turn = useRef(0), picks = dev ? [0.1, 0.5, 1] : [100_000, 1_000_000, 5_000_000], v = parseFloat(amount.replace(",", ".")) || 0;
  useEffect(() => {
    setQuote(null); if (!v) { setNote(null); return; } const me = ++turn.current; setNote({ text: "Working it out…" });
    const t = setTimeout(async () => { try { const r = await ask<BuyQuote>("/api/launch/buy", { mint, amount: v }); if (me === turn.current) { setQuote(r); setNote(null); } } catch (e) { if (me === turn.current) setNote({ text: (e as Error).message, bad: true }); } }, 500);
    return () => clearTimeout(t);
  }, [v, mint]);
  async function buy() {
    if (!quote) return; setBusy(true);
    try { const signed = await signTxs(wallet, [quote.tx]); const r = await ask<{ pending: boolean }>("/api/tx/send", { txs: signed }); setDone(r.pending ? "Sent. Solana is slow to confirm it: look at your wallet in a minute." : `You bought about ${many(quote.coins)} ${tick}.`); toast(r.pending ? "Sent to Solana" : "Bought"); }
    catch (e) { setNote({ text: (e as Error).message, bad: true }); setQuote(null); } finally { setBusy(false); }
  }
  if (done) return <p className="gets" role="status">{done}</p>;
  return (
    <fieldset className="firstbuy" disabled={busy}>
      <legend>Buy some now <small>optional, paid in {unit}</small></legend>
      <div className="quick four">{picks.map((p) => <button key={p} type="button" aria-pressed={v === p} onClick={() => setAmount(String(p))}>{many(p)}{dev ? " SOL" : ""}</button>)}<input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, "").slice(0, 12))} inputMode="decimal" placeholder="Other" aria-label={`Another amount, in ${unit}`} /></div>
      <p className={"gets" + (note?.bad ? " bad" : "")} role="status">{note?.text ?? (quote ? `About ${many(quote.coins)} ${tick}, ${pct(quote.share, 2)} of the supply${dev ? `. Your wallet pays ${inSol(quote.total)}.` : "."}` : "It is a second transaction, so someone else can buy before you do.")}</p>
      {quote && <button type="button" className="btn wide" onClick={buy}>{busy ? "Sign it in your wallet…" : `Buy ${tick}`}</button>}
    </fieldset>
  );
}
