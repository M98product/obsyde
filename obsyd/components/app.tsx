"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Told, WALLETS, ask, cut, inApp, signIn, walletOff } from "@/lib/client";
import { setSound, sfx, soundOn } from "@/lib/sound";
import { Copy, Ico, Mark, Modal, Pic } from "./bits";
import { Find } from "./find";

export type Me = { wallet: string | null; x: { id: string; handle: string; name: string; image: string | null } | null; id: string | null; coin: { mint: string; symbol: string; name: string; image: string | null } | null; projects: number; xOn: boolean; storage: boolean };
type Ctx = { me: Me | null; ready: boolean; setMe: (m: Me) => void; refresh: () => Promise<void>; connect: (why?: string) => void; connectX: () => void; toast: (text: string, bad?: boolean) => void };
const C = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(C);

/** Asks an address of the server now, and again every so often while the page is looked at. */
export function useLive<T>(path: string | null, every = 20_000) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState<string | null>(null), [n, setN] = useState(0);
  useEffect(() => {
    if (!path) { setData(null); return; } let on = true, t: ReturnType<typeof setTimeout>;
    const go = async () => { try { const j = await ask<T>(path); if (on) { setData(j); setError(null); } } catch (e) { if (on) setError((e as Error).message); } if (on && every) t = setTimeout(() => (document.hidden ? (t = setTimeout(go, every)) : go()), every); };
    go(); return () => { on = false; clearTimeout(t); };
  }, [path, every, n]);
  return { data, error, again: useCallback(() => setN((k) => k + 1), []) };
}

const X_WORDS: Record<string, [string, boolean]> = {
  ok: ["X connected", false], off: ["X sign-in is not switched on for this site yet.", true], denied: ["You said no on X. Nothing was connected.", true],
  failed: ["X sign-in did not go through. Try again.", true], taken: ["This X account is already linked to another wallet.", true], locked: ["Your dev coin was made under another X account, so that one stays linked.", true],
};
/** Back from X: says how it went, once, and cleans the address. */
function BackFromX({ toast, refresh }: Pick<Ctx, "toast" | "refresh">) {
  const q = useSearchParams(), path = usePathname(), router = useRouter(), seen = useRef(false);
  useEffect(() => {
    const how = q.get("x"); if (!how || seen.current) return; seen.current = true;
    const [text, bad] = X_WORDS[how] ?? X_WORDS.failed; toast(text, bad); refresh();
    const rest = new URLSearchParams(q); rest.delete("x"); router.replace(path + (rest.size ? "?" + rest : ""), { scroll: false });
  }, [q, path, router, toast, refresh]);
  return null;
}

const NAV = [["/", "Home", "home"], ["/leaderboard", "Leaderboard", "trophy"], ["/launch", "Launch", "launch"], ["/dashboard", "Dashboard", "dash"], ["/wallets", "Wallets", "wallet"], ["/fees", "Creator fees", "fees"], ["/portfolio", "Portfolio", "pie"]] as const;
const OWN = ["/dashboard", "/wallets", "/fees"];
/** The address of the official coin, one click to copy it. Until it is out, says so. */
function CaButton({ toast }: { toast: Ctx["toast"] }) {
  const ca = process.env.NEXT_PUBLIC_CA ?? "", [done, setDone] = useState(false);
  const copy = async () => { if (!ca) return toast("The Obsyd coin is not out yet. Its address will show here.."); try { await navigator.clipboard.writeText(ca); sfx("coin"); setDone(true); setTimeout(() => setDone(false), 1600); toast("CA copied"); } catch { toast(ca); } };
  return <button type="button" className={"ca" + (ca ? "" : " soon") + (done ? " done" : "")} onClick={copy} aria-label={ca ? "Copy the address of the official Obsyd coin" : "Official Obsyd coin, not out yet"} title={ca || "Not out yet"}><b>CA</b><span>{ca ? cut(ca) : "soon"}</span>{ca && <Ico k={done ? "check" : "copy"} size={14} />}</button>;
}
/** The bar of icons: a white thumb slides under the page one is on, and light follows the mouse along its edge. */
function Dock({ path, wallet }: { path: string; wallet: boolean }) {
  const at = NAV.findIndex(([to]) => to === (path.startsWith("/dev/") ? "/leaderboard" : path));
  return (
    <nav className="dock" aria-label="Main" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", e.clientX - r.left + "px"); }}>
      <span className="thumb" style={{ transform: `translateX(${Math.max(0, at) * 100}%)`, opacity: at < 0 ? 0 : 1 }} aria-hidden="true" />
      {NAV.map(([to, name, icon], i) => <Link key={to} href={to} aria-label={name} className={!wallet && OWN.includes(to) ? "dim" : undefined} aria-current={i === at ? "page" : undefined} onClick={() => sfx("tap")}><Ico k={icon} size={18} /><span className="tip" aria-hidden="true">{name}{!wallet && OWN.includes(to) ? ", needs your wallet" : ""}</span></Link>)}
    </nav>
  );
}

export function App({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null), [ready, setReady] = useState(false), [dialog, setDialog] = useState<string | null>(null), [menu, setMenu] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; text: string; bad: boolean }[]>([]), path = usePathname(), [find, setFind] = useState(false), [loud, setLoud] = useState(false);
  const closeFind = useCallback(() => setFind(false), []);
  useEffect(() => { setLoud(soundOn()); const key = (e: KeyboardEvent) => { if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setFind(true); } }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, []);
  const refresh = useCallback(async () => { try { setMe(await ask<Me>("/api/me")); } catch {} setReady(true); }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => setMenu(false), [path]);
  const toast = useCallback((text: string, bad = false) => { const id = Date.now() + Math.random(); setToasts((l) => [...l.slice(-2), { id, text, bad }]); setTimeout(() => setToasts((l) => l.filter((t) => t.id !== id)), bad ? 6500 : 3200); }, []);
  const connect = useCallback((why?: string) => setDialog(why ?? ""), []);
  const connectX = useCallback(() => { location.href = `/api/auth/x/start?back=${encodeURIComponent(location.pathname + location.search)}`; }, []);
  const out = async () => { setMenu(false); await walletOff(); try { setMe(await ask<Me>("/api/auth/logout", {})); toast("Signed out"); } catch {} };
  const dropX = async () => { try { setMe(await ask<Me>("/api/auth/x/unlink", {})); toast("X disconnected"); } catch (e) { toast((e as Error).message, true); } };
  const here = !!(me?.wallet || me?.x);

  return (
    <C.Provider value={{ me, ready, setMe, refresh, connect, connectX, toast }}>
      <Suspense fallback={null}><BackFromX toast={toast} refresh={refresh} /></Suspense>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="top">
        <Link href="/" className="brand" aria-label="Obsyd, home"><Mark size={30} /><b>obsyd</b></Link>
        <Dock path={path} wallet={!!me?.wallet} />
        <div className="acct">
          <CaButton toast={toast} />
          <button type="button" className="round" aria-label={loud ? "Turn sounds off" : "Turn sounds on"} aria-pressed={loud} onClick={() => { setSound(!loud); setLoud(!loud); sfx("coin"); }}><Ico k={loud ? "sound" : "mute"} size={17} /></button>
          <button type="button" className="round" aria-label="Find a dev" title="Find a dev (Ctrl K)" onClick={() => setFind(true)}><Ico k="search" size={17} /></button>
          {!ready ? <span className="btn ghost wait" aria-hidden="true">Connect</span> : !here ? <button type="button" className="btn hot" onClick={() => connect()}>Connect<Mark size={20} /></button> : (
            <div className="menu-wrap">
              <button type="button" className="me" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
                <Pic src={me!.x?.image ?? me!.coin?.image} name={me!.x?.handle ?? me!.wallet ?? "?"} size={26} round /><span>{me!.x ? "@" + me!.x.handle : cut(me!.wallet)}</span><Ico k="down" size={14} />
              </button>
              {menu && (
                <div className="menu" role="menu">
                  <div className="row"><span><Ico k="wallet" />{me!.wallet ? <Copy text={me!.wallet} /> : "No wallet yet"}</span>{!me!.wallet && <button type="button" className="mini" onClick={() => { setMenu(false); connect(); }}>Connect</button>}</div>
                  <div className="row"><span><Ico k="x" />{me!.x ? "@" + me!.x.handle : "No X yet"}</span>{me!.x ? (!me!.coin && <button type="button" className="mini" onClick={dropX}>Disconnect</button>) : <button type="button" className="mini" disabled={!me!.xOn} title={me!.xOn ? undefined : "X sign-in is not switched on for this site yet"} onClick={connectX}>Connect</button>}</div>
                  {me!.wallet && <Link role="menuitem" href={`/dev/${me!.id}`}>Your dev page</Link>}
                  <Link role="menuitem" href="/launch">{me!.coin ? "Launch a project" : "Create your dev coin"}</Link>
                  <button role="menuitem" type="button" onClick={out}>Sign out</button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="foot">
        <div><Mark size={22} /><span>Obsyd creates coins on pump.fun with your own wallet. It never holds your money or your keys.</span></div>
        <p>Coins made here are memecoins. They can lose all their value. Nothing on this site is financial advice.</p>
        <nav aria-label="More"><a href="https://x.com/Obsydb" target="_blank" rel="noopener noreferrer">X @Obsydb</a><Link href="/setup">Site status</Link><a href="https://pump.fun" target="_blank" rel="noopener noreferrer">pump.fun</a></nav>
      </footer>
      {find && <Find onClose={closeFind} />}
      {dialog !== null && <ConnectDialog why={dialog} onClose={() => setDialog(null)} />}
      <div className="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className={"toast" + (t.bad ? " bad" : "")}>{t.text}</div>)}</div>
    </C.Provider>
  );
}

function ConnectDialog({ why, onClose }: { why: string; onClose: () => void }) {
  const { me, setMe, toast, connectX } = useApp(), [busy, setBusy] = useState<string | null>(null), [error, setError] = useState(""), [found, setFound] = useState<string[]>([]);
  useEffect(() => { const look = () => setFound(WALLETS.filter((w) => w.get()).map((w) => w.id)); look(); const t = setTimeout(look, 600); return () => clearTimeout(t); }, []);
  const go = async (id: string) => {
    setBusy(id); setError("");
    try { const r = await signIn(id); setMe(r); if (r.note) toast(r.note, true); else toast("Wallet connected"); onClose(); }
    catch (e) { setError((e as Told).message); } finally { setBusy(null); }
  };
  return (
    <Modal title="Connect" onClose={onClose}>
      <h2>Connect your wallet</h2>
      <p className="lead">{why || "Your wallet signs a few words to prove it is yours. That costs nothing and sends no transaction."}</p>
      <div className="choices">
        {WALLETS.map((w) => found.includes(w.id)
          ? <button key={w.id} type="button" className="choice" disabled={!!busy} onClick={() => go(w.id)}><Ico k="wallet" /><b>{w.name}</b><span>{busy === w.id ? "Waiting for your wallet…" : me?.wallet ? "Switch to it" : "Detected"}</span></button>
          : <a key={w.id} className="choice off" href={w.url} target="_blank" rel="noopener noreferrer"><Ico k="wallet" /><b>{w.name}</b><span>Install <Ico k="out" size={13} /></span></a>)}
      </div>
      {!found.length && <p className="note">On a phone, open this page inside your wallet app: {inApp().map(([n, u], i) => <span key={n}>{i ? " or " : ""}<a href={u}>{n}</a></span>)}.</p>}
      {error && <p className="oops" role="alert">{error}</p>}
      {me?.xOn && !me.x && <><hr /><button type="button" className="btn wide" onClick={connectX}><Ico k="x" />Continue with X</button><p className="note">X only tells Obsyd who you are. It cannot post or read your messages.</p></>}
    </Modal>
  );
}

/** A page that needs the wallet: says so, with the button, until it is there. */
export function NeedWallet({ title, text }: { title: string; text: string }) {
  const { connect, ready } = useApp();
  return <div className="page narrow"><div className="empty"><Mark size={44} /><h1>{title}</h1><p>{text}</p>{ready && <button type="button" className="btn white" onClick={() => connect()}><Ico k="wallet" />Connect wallet</button>}</div></div>;
}
