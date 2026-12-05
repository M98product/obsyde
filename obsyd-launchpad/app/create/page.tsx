"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { decodeEventLog, parseEther } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { ConnectButton } from "@/components/Header";
import { CharityLogo } from "@/components/CharityCard";
import { charityMeta } from "@/lib/charities";
import { Avatar, Socials } from "@/components/CoinCard";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, robinhood } from "@/lib/config";
import { useCharities, useDonationWallet, useShares } from "@/lib/hooks";
import { charityStatus, errMsg, fmtEth, pct } from "@/lib/utils";

const fmtE = (n: number) => fmtEth(n, 5);

const MAX_IMG = 2 * 1024 * 1024;

function Step({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="step">
      <div className="step-head">
        <span className="step-n">{n}</span>
        <div>
          <h2>{title}</h2>
          <p className="muted">{hint}</p>
        </div>
      </div>
      <div className="step-body">{children}</div>
    </section>
  );
}

export default function CreatePage() {
  const router = useRouter();
  const { isConnected, chainId, address } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { charities } = useCharities();
  const shares = useShares();
  const dw = useDonationWallet();
  const active = charities.map((c, i) => ({ ...c, id: i })).filter((c) => c.active);

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [localPreview, setLocalPreview] = useState("");
  const [twitter, setTwitter] = useState("");
  const [telegram, setTelegram] = useState("");
  const [website, setWebsite] = useState("");
  const [charityId, setCharityId] = useState<number | null>(null);
  const [feeBps, setFeeBps] = useState(100);
  const [initialBuy, setInitialBuy] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [over, setOver] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const toCharity = (feeBps * shares.charityShare) / 10_000;
  const toPlatform = (feeBps * shares.platformShare) / 10_000;
  const toCreator = feeBps - toCharity - toPlatform;

  async function upload(file: File) {
    setMsg(null);
    if (!/^image\/(png|jpe?g|gif|webp)$/.test(file.type)) return setMsg({ t: "err", m: "Accepted formats: .jpg, .png, .gif or .webp." });
    if (file.size > MAX_IMG) return setMsg({ t: "err", m: "Image too large (2 MB max)." });
    setLocalPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const r = await fetch(`/api/upload`, { method: "POST", body: file, headers: { "content-type": file.type } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Upload failed");
      setImage(j.url);
    } catch (e) {
      setLocalPreview("");
      setShowUrl(true);
      setMsg({ t: "err", m: `${errMsg(e)} You can paste an image link instead.` });
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setMsg(null);
    if (!LAUNCHPAD) return setMsg({ t: "err", m: "The contract isn't deployed yet." });
    if (!name.trim() || !symbol.trim()) return setMsg({ t: "err", m: "Name and ticker are required." });
    if (!image.trim()) return setMsg({ t: "err", m: "Add an image." });
    if (charityId === null) return setMsg({ t: "err", m: "Choose the charity that will receive donations." });
    let value = 0n;
    try {
      value = initialBuy ? parseEther(initialBuy.replace(",", ".")) : 0n;
    } catch {
      return setMsg({ t: "err", m: "Invalid initial buy amount." });
    }
    setBusy(true);
    try {
      const call = {
        address: LAUNCHPAD,
        abi: launchpadAbi,
        functionName: "createCoin",
        args: [
          {
            name: name.trim(),
            symbol: symbol.trim().toUpperCase(),
            image: image.trim(),
            description: description.trim(),
            twitter: twitter.trim(),
            telegram: telegram.trim(),
            website: website.trim(),
            charityId: BigInt(charityId),
            feeBps: BigInt(feeBps),
            minTokensOut: 0n,
          },
        ],
        value,
      } as const;
      const gas = await client!.estimateContractGas({ ...call, account: address } as unknown as Parameters<NonNullable<typeof client>["estimateContractGas"]>[0]);
      const hash = await writeContractAsync({ ...call, gas: (gas * 13n) / 10n, chainId: robinhood.id } as unknown as Parameters<typeof writeContractAsync>[0]);
      setMsg({ t: "ok", m: "Transaction sent, creating…" });
      const rc = await client!.waitForTransactionReceipt({ hash });
      if (rc.status !== "success") throw new Error("Transaction failed.");
      for (const log of rc.logs) {
        try {
          const ev = decodeEventLog({ abi: launchpadAbi, data: log.data, topics: log.topics });
          if (ev.eventName === "CoinCreated") return router.push(`/coin/${(ev.args as { token: string }).token}`);
        } catch {}
      }
      router.push("/");
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  const preview = localPreview || image;
  const charity = charityId !== null ? charities[charityId] : undefined;

  return (
    <div className="wrap page">
      <Link href="/" className="back">← All coins</Link>
      <div className="trader-head" style={{ alignItems: "flex-end" }}>
        <div>
          <h1>Launch a coin</h1>
          <p className="lede">
            Free to launch: you only pay the network gas. Fill in the five steps below, then confirm in your wallet.
          </p>
        </div>
      </div>

      <div className="create-grid">
        <div className="panel" style={{ padding: 0 }}>
          <Step n={1} title="Coin details" hint="The name and ticker people will see everywhere. They can't be changed after launch.">
            <div className="grid2">
              <div className="field">
                <label>Name<span className="req"> *</span> <span className="opt">({name.length}/64)</span></label>
                <input className="input" maxLength={64} placeholder="e.g. Ocean Cleanup" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="field">
                <label>Ticker<span className="req"> *</span> <span className="opt">({symbol.length}/16)</span></label>
                <input className="input" maxLength={16} placeholder="e.g. OCEAN" value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
              </div>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Description <span className="opt">(optional)</span></label>
              <textarea className="textarea" maxLength={600} placeholder="What is this coin about, and why this cause?" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </Step>

          <Step n={2} title="Image and links" hint="A square image works best (.jpg, .png, .gif or .webp, max 2 MB). Links are optional.">
            <div style={{ display: "flex", gap: 14, marginBottom: 8 }}>
              <div
                className={`drop${over ? " over" : ""}`}
                style={{ flex: 1 }}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) upload(f); }}
              >
                <div>
                  {uploading ? "Uploading…" : <>Drag and drop an image, or <u>choose a file</u></>}
                  <div className="dim" style={{ fontSize: "0.8rem", marginTop: 6 }}>Required</div>
                </div>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden
                  onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </div>
              <div className="preview" style={{ backgroundImage: preview ? `url("${preview}")` : undefined }} />
            </div>
            <button className="link-btn" onClick={() => setShowUrl((v) => !v)}>
              {showUrl ? "Hide" : "Or paste an image link instead"}
            </button>
            {showUrl && <input className="input" style={{ marginTop: 8 }} placeholder="https://…/image.png" value={image} onChange={(e) => { setImage(e.target.value); setLocalPreview(""); }} />}
            <div className="grid3" style={{ marginTop: 16 }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>X / Twitter</label>
                <input className="input" placeholder="x.com/yourcoin" value={twitter} onChange={(e) => setTwitter(e.target.value)} />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Telegram</label>
                <input className="input" placeholder="t.me/yourcoin" value={telegram} onChange={(e) => setTelegram(e.target.value)} />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Website</label>
                <input className="input" placeholder="yourcoin.com" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>
            </div>
          </Step>

          <Step n={3} title="Choose a charity" hint="It receives a share of every trade, forwarded in SOL to its Donate.gg address. This choice is permanent.">
            {active.length === 0 ? (
              <div className="notice">No charities available yet.</div>
            ) : (
              <div className="grid2">
                {active.map((c) => (
                  <div key={c.id} className={`charity-opt${charityId === c.id ? " on" : ""}`} onClick={() => setCharityId(c.id)}>
                    <CharityLogo name={c.name} id={c.id} size={38} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{c.name}</div>
                      <div className="dim" style={{ fontSize: "0.8rem" }}>
                        {charityMeta(c.name, c.id).category} · {charityStatus(c, dw) === "collected" ? "forwarded in SOL" : charityStatus(c) === "pending" ? "held until it connects" : charityStatus(c) === "solana" ? "paid in SOL" : "paid live"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Step>

          <Step n={4} title="Set your trading fee" hint="Charged on every buy and sell. A higher fee means more for the charity and for you, but it costs traders more.">
            <div className="row" style={{ marginBottom: 10 }}>
              <span className="muted">Fee per trade</span>
              <span className="fee-v">{pct(feeBps)}</span>
            </div>
            <input type="range" min={50} max={200} step={5} value={feeBps}
              style={{ ["--p" as string]: `${((feeBps - 50) / 150) * 100}%` }}
              onChange={(e) => setFeeBps(Number(e.target.value))} />
            <div className="row dim" style={{ fontSize: "0.8rem", marginTop: 6 }}><span>0.5%</span><span>2%</span></div>
            <div className="split-legend">
              <div><span className="sw" style={{ background: "var(--up)" }} />Charity<b>{pct(toCharity)}</b></div>
              <div><span className="sw" style={{ background: "var(--text)" }} />You (creator rewards)<b>{pct(toCreator)}</b></div>
              {toPlatform > 0 && <div><span className="sw" style={{ background: "#555" }} />Platform<b>{pct(toPlatform)}</b></div>}
            </div>
            <p className="dim" style={{ fontSize: "0.82rem", marginTop: 10 }}>
              Example: on a 1 ETH trade, {fmtE(toCharity / 10_000)} ETH goes to the charity and {fmtE(toCreator / 10_000)} ETH to you.
            </p>
          </Step>

          <Step n={5} title="Buy first (optional)" hint="Buy your own coin in the same transaction as the launch, so nobody can buy before you.">
            <div className="amount">
              <input className="input" inputMode="decimal" placeholder="0.0" value={initialBuy} onChange={(e) => setInitialBuy(e.target.value)} />
              <span>ETH</span>
            </div>
          </Step>

          <div className="step" style={{ borderBottom: 0 }}>
            {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}
            {!isConnected || chainId !== robinhood.id ? (
              <div className="row"><span className="muted">Connect your wallet to launch.</span><ConnectButton /></div>
            ) : (
              <button className="btn primary full" disabled={busy || uploading} onClick={submit}>
                {busy ? "Launching…" : "Launch coin"}
              </button>
            )}
          </div>
        </div>

        <aside style={{ position: "sticky", top: "5.5rem", display: "grid", gap: 16 }}>
          <div className="label">Preview</div>
          <div className="panel card">
            <div className="card-top">
              <Avatar src={preview} name={name || "?"} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <h3><b>{name || "Coin name"}</b> <span>${symbol || "TICKER"}</span></h3>
                <div className="desc">{description || "Your description will appear here."}</div>
              </div>
            </div>
            <div className="chips" style={{ marginTop: 12 }}>
              <span className="chip">♥ {charity?.name || "No charity yet"}</span>
              <span className="chip">{pct(feeBps)} fee</span>
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              <div className="bar" style={{ flex: 1 }}><div style={{ width: "0%" }} /></div>
              <span className="dim" style={{ fontSize: "0.8rem" }}>0%</span>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <span className="dim" style={{ fontSize: "0.8rem" }}>Just launched</span>
              <Socials twitter={twitter} telegram={telegram} website={website} />
            </div>
          </div>
          <div className="panel pad">
            <h2 style={{ fontSize: "1rem", marginBottom: 10 }}>What happens next</h2>
            <ol className="steps-list">
              <li>Your coin goes live instantly on a bonding curve: the price rises as people buy.</li>
              <li>Every trade sets aside the charity&apos;s share on-chain, then it is forwarded to the charity in SOL.</li>
              <li>Your share adds up as creator rewards. Claim it from the top bar.</li>
              <li>At ~4.25 ETH raised, liquidity moves to Uniswap and the LP tokens are burned.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
