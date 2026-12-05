"use client";
import { useState } from "react";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, explorer, robinhood } from "@/lib/config";
import { useCharities, useDonationWallet, useEthUsd, useLatestCoins } from "@/lib/hooks";
import CharityCard from "@/components/CharityCard";
import { charityStatus, errMsg, fmtEth, short } from "@/lib/utils";

export default function CharitiesPage() {
  const { charities, isLoading, refetch } = useCharities();
  const { coins } = useLatestCoins(500);
  const ethUsd = useEthUsd();
  const { isConnected } = useAccount();
  const dw = useDonationWallet();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  const list = charities.map((c, id) => ({ ...c, id, coins: coins.filter((x) => x.charityId === id).length }));
  const total = charities.reduce((s, c) => s + c.donated, 0n);
  const held = charities.reduce((s, c) => s + c.held, 0n);
  const sent = charities.reduce((s, c) => s + c.released, 0n);

  async function release(id: number) {
    setBusy(id);
    setMsg(null);
    try {
      const hash = await writeContractAsync({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "releaseDonations", args: [BigInt(id)], chainId: robinhood.id });
      await client!.waitForTransactionReceipt({ hash });
      setMsg({ t: "ok", m: "Donations sent to the charity." });
      refetch();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="wrap page">
      <div className="trader-head">
        <div>
          <h1>Charities</h1>
          <p className="lede" style={{ maxWidth: "60ch" }}>
            Every donation is recorded on-chain. The charities&apos; share of each trade goes to the Obsyd donation wallet, and we
            forward it to each charity&apos;s Solana address on Donate.gg. Both wallets are public, so anyone can check that everything is passed on.
          </p>
        </div>
        <dl className="stats">
          <div><dt>Total donated</dt><dd className="up">{fmtEth(total, 5)} ETH</dd></div>
          <div><dt>Collected</dt><dd>{fmtEth(sent, 5)} ETH</dd></div>
          {dw && dw !== "0x0000000000000000000000000000000000000000" ? (
            <div><dt>Donation wallet</dt><dd><a href={explorer(`address/${dw}`)} target="_blank" rel="noreferrer">{short(dw)} ↗</a></dd></div>
          ) : (
            <div><dt>Held on-chain</dt><dd>{fmtEth(held, 5)} ETH</dd></div>
          )}
        </dl>
      </div>

      {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: "1rem" }}>{msg.m}</div>}

      {isLoading ? (
        <div className="empty">Loading…</div>
      ) : list.length === 0 ? (
        <div className="empty">No charities yet.</div>
      ) : (
        <div className="c-grid">
          {list.map((c) => (
            <CharityCard
              key={c.id}
              c={c}
              id={c.id}
              coins={c.coins}
              ethUsd={ethUsd}
              action={
                c.held > 0n && !["pending", "collected"].includes(charityStatus(c, dw)) && isConnected ? (
                  <button className="btn sm" disabled={busy !== null} onClick={() => release(c.id)}>
                    {busy === c.id ? "Sending…" : "Send now"}
                  </button>
                ) : undefined
              }
            />
          ))}
        </div>
      )}

      <div className="how" style={{ marginTop: "3rem", border: "1px solid var(--edge)", borderRadius: "var(--r-m)" }}>
        <div>
          <h2>1. Collected on every trade</h2>
          <p>The charity&apos;s share of each trade is sent by the smart contract to the public Obsyd donation wallet, instantly.</p>
        </div>
        <div>
          <h2>2. Forwarded in SOL</h2>
          <p>We regularly bridge the collected ETH to Solana and send it as SOL to the charity&apos;s Donate.gg address.</p>
        </div>
        <div>
          <h2>3. Checkable by anyone</h2>
          <p>Every transfer in and out is public: follow the donation wallet on Blockscout and each charity&apos;s address on Solscan.</p>
        </div>
      </div>
    </div>
  );
}
