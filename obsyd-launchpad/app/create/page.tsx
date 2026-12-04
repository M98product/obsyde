"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { decodeEventLog, parseEther } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { ConnectButton } from "@/components/Header";
import { Avatar } from "@/components/CoinCard";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, robinhood } from "@/lib/config";
import { useCharities } from "@/lib/hooks";
import { errMsg } from "@/lib/utils";

export default function CreatePage() {
  const router = useRouter();
  const { isConnected, chainId } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { charities } = useCharities();
  const active = charities.map((c, i) => ({ ...c, id: i })).filter((c) => c.active);

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [charityId, setCharityId] = useState<number | null>(null);
  const [initialBuy, setInitialBuy] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  async function upload(file: File) {
    if (file.size > 4 * 1024 * 1024) return setMsg({ t: "err", m: "Image trop lourde (4 Mo max)." });
    setUploading(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/upload?filename=${encodeURIComponent(file.name)}`, { method: "POST", body: file });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Upload impossible");
      setImage(j.url);
    } catch (e) {
      setMsg({ t: "err", m: `${errMsg(e)} — tu peux coller un lien d'image à la place.` });
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setMsg(null);
    if (!LAUNCHPAD) return setMsg({ t: "err", m: "Le contrat n'est pas encore déployé." });
    if (!name.trim() || !symbol.trim()) return setMsg({ t: "err", m: "Nom et symbole obligatoires." });
    if (charityId === null) return setMsg({ t: "err", m: "Choisis l'association qui recevra les dons." });
    let value = 0n;
    try {
      value = initialBuy ? parseEther(initialBuy.replace(",", ".")) : 0n;
    } catch {
      return setMsg({ t: "err", m: "Montant d'achat initial invalide." });
    }
    setBusy(true);
    try {
      const hash = await writeContractAsync({
        address: LAUNCHPAD,
        abi: launchpadAbi,
        functionName: "createCoin",
        args: [name.trim(), symbol.trim().toUpperCase(), image.trim(), description.trim(), BigInt(charityId), 0n],
        value,
        chainId: robinhood.id,
      });
      setMsg({ t: "ok", m: "Transaction envoyée, création en cours…" });
      const rc = await client!.waitForTransactionReceipt({ hash });
      if (rc.status !== "success") throw new Error("La transaction a échoué.");
      for (const log of rc.logs) {
        try {
          const ev = decodeEventLog({ abi: launchpadAbi, data: log.data, topics: log.topics });
          if (ev.eventName === "CoinCreated") {
            router.push(`/coin/${(ev.args as { token: string }).token}`);
            return;
          }
        } catch {}
      }
      router.push("/");
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap" style={{ maxWidth: 760, paddingTop: 44 }}>
      <div className="label">Nouveau coin</div>
      <h1 style={{ fontSize: 40, letterSpacing: "-.035em", margin: "10px 0 8px" }}>Créer un coin</h1>
      <p className="muted" style={{ marginBottom: 28, lineHeight: 1.55 }}>
        La création est gratuite (tu paies seulement le gas). Sur chaque trade, 1 % de frais : 0,5 % pour
        l&apos;association que tu choisis, 0,5 % pour la plateforme. Ce choix est définitif.
      </p>

      <div className="panel pad">
        <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20 }}>
          <Avatar src={image} name={name} lg />
          <div style={{ flex: 1 }}>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>Image (lien ou fichier)</label>
              <input className="input" placeholder="https://…/image.png" value={image} onChange={(e) => setImage(e.target.value)} />
            </div>
            <label className="btn" style={{ height: 34, fontSize: 13 }}>
              {uploading ? "Envoi…" : "Importer un fichier"}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              />
            </label>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
          <div className="field">
            <label>Nom</label>
            <input className="input" maxLength={32} placeholder="Ex : Ocean Cleanup" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label>Symbole</label>
            <input
              className="input mono"
              maxLength={12}
              placeholder="OCEAN"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase().replace(/\s/g, ""))}
            />
          </div>
        </div>

        <div className="field">
          <label>Description</label>
          <textarea
            className="textarea"
            maxLength={500}
            placeholder="L'histoire du coin, pourquoi cette cause…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Association bénéficiaire</label>
          {active.length === 0 ? (
            <div className="notice">Aucune association disponible pour l&apos;instant.</div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {active.map((c) => (
                <div key={c.id} className={`charity-opt${charityId === c.id ? " on" : ""}`} onClick={() => setCharityId(c.id)}>
                  <div className="dot" />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    {c.website && <div className="dim" style={{ fontSize: 12 }}>{c.website.replace(/^https?:\/\//, "")}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label>Achat initial (optionnel, en ETH)</label>
          <div className="amount">
            <input className="input" inputMode="decimal" placeholder="0.0" value={initialBuy} onChange={(e) => setInitialBuy(e.target.value)} />
            <span>ETH</span>
          </div>
          <span className="dim" style={{ fontSize: 12 }}>
            Tu achètes en premier, dans la même transaction, pour éviter de te faire devancer.
          </span>
        </div>

        {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}

        {!isConnected || chainId !== robinhood.id ? (
          <div style={{ display: "flex" }}>
            <ConnectButton />
          </div>
        ) : (
          <button className="btn primary big full" disabled={busy} onClick={submit}>
            {busy ? "Création…" : "Lancer le coin"}
          </button>
        )}
      </div>
    </div>
  );
}
