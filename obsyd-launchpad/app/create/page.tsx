"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { decodeEventLog, parseEther } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { ConnectButton } from "@/components/Header";
import { Avatar, Socials } from "@/components/CoinCard";
import Tilt from "@/components/Tilt";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, robinhood } from "@/lib/config";
import { useCharities, useShares } from "@/lib/hooks";
import { errMsg, pct } from "@/lib/utils";

const MAX_IMG = 2 * 1024 * 1024;

export default function CreatePage() {
  const router = useRouter();
  const { isConnected, chainId, address } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { charities } = useCharities();
  const shares = useShares();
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
    if (!/^image\/(png|jpe?g|gif|webp)$/.test(file.type)) return setMsg({ t: "err", m: "Formats acceptés : .jpg, .png, .gif ou .webp." });
    if (file.size > MAX_IMG) return setMsg({ t: "err", m: "Image trop lourde (2 Mo max)." });
    setLocalPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const r = await fetch(`/api/upload`, { method: "POST", body: file, headers: { "content-type": file.type } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Upload impossible");
      setImage(j.url);
    } catch (e) {
      setLocalPreview("");
      setShowUrl(true);
      setMsg({ t: "err", m: `${errMsg(e)} Tu peux coller un lien d'image à la place.` });
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setMsg(null);
    if (!LAUNCHPAD) return setMsg({ t: "err", m: "Le contrat n'est pas encore déployé." });
    if (!name.trim() || !symbol.trim()) return setMsg({ t: "err", m: "Nom et symbole obligatoires." });
    if (!image.trim()) return setMsg({ t: "err", m: "Ajoute une image." });
    if (charityId === null) return setMsg({ t: "err", m: "Choisis l'association qui recevra les dons." });
    let value = 0n;
    try {
      value = initialBuy ? parseEther(initialBuy.replace(",", ".")) : 0n;
    } catch {
      return setMsg({ t: "err", m: "Montant d'achat initial invalide." });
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
      setMsg({ t: "ok", m: "Transaction envoyée, création en cours…" });
      const rc = await client!.waitForTransactionReceipt({ hash });
      if (rc.status !== "success") throw new Error("La transaction a échoué.");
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
    <div className="wrap" style={{ paddingTop: 44 }}>
      <div className="label">Nouveau coin</div>
      <h1 className="h-title" style={{ margin: "12px 0 10px" }}>Créer un coin</h1>
      <p className="muted" style={{ marginBottom: 28, lineHeight: 1.55, maxWidth: 680 }}>
        Création gratuite (tu paies seulement le gas). Tu choisis tes frais et l&apos;association : {pct(shares.charityShare)} des frais
        lui sont reversés à chaque trade, le reste devient tes creator rewards.
      </p>

      <div className="create-grid">
        <div className="panel pad" style={{ padding: 26 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 220px", gap: 14 }}>
            <div className="field">
              <label>Nom du projet<span className="req">*</span> <span className="opt">({name.length}/64)</span></label>
              <input className="input" maxLength={64} placeholder="Proxima" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label>Symbole<span className="req">*</span> <span className="opt">({symbol.length}/16)</span></label>
              <input className="input mono" maxLength={16} placeholder="PXM" value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            </div>
          </div>

          <div className="field">
            <label>Description <span className="opt">(optionnel)</span></label>
            <textarea className="textarea" maxLength={600} placeholder="Entre une description…" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="field">
            <label>Image<span className="req">*</span></label>
            <div style={{ display: "flex", gap: 14 }}>
              <div
                className={`drop${over ? " over" : ""}`}
                style={{ flex: 1 }}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) upload(f); }}
              >
                <div>
                  <div style={{ fontSize: 22, marginBottom: 6 }}>⇪</div>
                  {uploading ? "Envoi…" : <>Glisse ton image ou <u>choisis un fichier</u></>}
                  <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>.jpg, .png, .gif ou .webp (2 Mo max)</div>
                </div>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden
                  onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </div>
              <div>
                <div className="label" style={{ marginBottom: 6 }}>Aperçu</div>
                <div className="preview" style={{ backgroundImage: preview ? `url("${preview}")` : undefined }} />
              </div>
            </div>
            <button className="dim" style={{ background: "none", border: 0, textAlign: "left", fontSize: 12, cursor: "pointer" }} onClick={() => setShowUrl((s) => !s)}>
              {showUrl ? "▾" : "▸"} ou colle un lien d&apos;image
            </button>
            {showUrl && <input className="input" placeholder="https://…/image.png" value={image} onChange={(e) => { setImage(e.target.value); setLocalPreview(""); }} />}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            <div className="field">
              <label>X / Twitter <span className="opt">(optionnel)</span></label>
              <input className="input" placeholder="x.com/proxima" value={twitter} onChange={(e) => setTwitter(e.target.value)} />
            </div>
            <div className="field">
              <label>Telegram <span className="opt">(optionnel)</span></label>
              <input className="input" placeholder="t.me/proxima" value={telegram} onChange={(e) => setTelegram(e.target.value)} />
            </div>
            <div className="field">
              <label>Site web <span className="opt">(optionnel)</span></label>
              <input className="input" placeholder="proxima.io" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
          </div>

          <div className="field">
            <label>Association bénéficiaire<span className="req">*</span></label>
            {active.length === 0 ? (
              <div className="notice">Aucune association disponible pour l&apos;instant.</div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
                {active.map((c) => (
                  <div key={c.id} className={`charity-opt${charityId === c.id ? " on" : ""}`} onClick={() => setCharityId(c.id)}>
                    <div className="dot" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{c.name}</div>
                      {c.website && <div className="dim" style={{ fontSize: 12 }}>{c.website.replace(/^https?:\/\//, "")}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="field">
            <label className="row">
              <span>Frais du coin</span>
              <span className="mono lime" style={{ fontSize: 15 }}>{pct(feeBps)} par trade</span>
            </label>
            <input type="range" min={50} max={200} step={5} value={feeBps}
              style={{ ["--p" as string]: `${((feeBps - 50) / 150) * 100}%` }}
              onChange={(e) => setFeeBps(Number(e.target.value))} />
            <div className="split3" style={{ marginTop: 8 }}>
              <div style={{ flex: toCharity, background: "var(--lime)" }} />
              {toPlatform > 0 && <div style={{ flex: toPlatform, background: "#555" }} />}
              <div style={{ flex: toCreator, background: "#e9e9e2" }} />
            </div>
            <div className="row" style={{ fontSize: 13, flexWrap: "wrap" }}>
              <span className="lime">♥ {pct(toCharity)} → association</span>
              {toPlatform > 0 && <span className="muted">{pct(toPlatform)} → plateforme</span>}
              <span>★ {pct(toCreator)} → toi (creator rewards)</span>
            </div>
          </div>

          <div className="field">
            <label>Achat initial <span className="opt">(optionnel)</span></label>
            <div className="amount">
              <input className="input" inputMode="decimal" placeholder="0.0" value={initialBuy} onChange={(e) => setInitialBuy(e.target.value)} />
              <span>ETH</span>
            </div>
            <span className="dim" style={{ fontSize: 12 }}>Tu achètes en premier, dans la même transaction, pour ne pas te faire devancer.</span>
          </div>

          {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}

          {!isConnected || chainId !== robinhood.id ? (
            <div style={{ display: "flex" }}><ConnectButton /></div>
          ) : (
            <button className="btn primary big full" disabled={busy || uploading} onClick={submit}>
              {busy ? "Création…" : "Créer le coin"}
            </button>
          )}
        </div>

        <div style={{ position: "sticky", top: 120, display: "grid", gap: 14 }}>
          <div className="label">Aperçu de ta carte</div>
          <Tilt className="panel" max={14}>
            <div className="card">
              <div className="card-top pop">
                <Avatar src={preview} name={name || "?"} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3><b>{name || "Nom du coin"}</b> <span>${symbol || "TICKER"}</span></h3>
                  <div className="desc">{description || "Ta description apparaîtra ici."}</div>
                </div>
              </div>
              <div className="chips" style={{ marginTop: 12 }}>
                <span className={`chip${charity ? "" : " gray"}`}>♥ {charity?.name || "Association"}</span>
                <span className="chip gray">{pct(feeBps)} frais</span>
              </div>
              <div className="row" style={{ marginTop: 14 }}>
                <div className="bar" style={{ flex: 1 }}><div style={{ width: "0%" }} /></div>
                <span className="mono dim" style={{ fontSize: 12 }}>0%</span>
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <span className="dim mono" style={{ fontSize: 11 }}>à l&apos;instant</span>
                <Socials twitter={twitter} telegram={telegram} website={website} />
              </div>
            </div>
          </Tilt>
          <div className="panel pad" style={{ fontSize: 13, lineHeight: 1.6 }}>
            <div className="label" style={{ marginBottom: 8 }}>Comment ça marche</div>
            <div className="muted">1. Ton coin démarre sur une bonding curve.</div>
            <div className="muted">2. Chaque trade paie {pct(feeBps)} de frais : l&apos;association reçoit sa part instantanément.</div>
            <div className="muted">3. Tes rewards s&apos;accumulent : clique sur « Claim » en haut du site.</div>
            <div className="muted">4. À ~4,25 ETH, la liquidité part sur Uniswap (LP brûlés).</div>
          </div>
        </div>
      </div>
    </div>
  );
}
