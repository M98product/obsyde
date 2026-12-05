"use client";
import { useState } from "react";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, robinhood } from "@/lib/config";
import { useCharities, useEthUsd, useLatestCoins } from "@/lib/hooks";
import CharityCard from "@/components/CharityCard";
import { charityStatus, errMsg, fmtEth } from "@/lib/utils";

export default function CharitiesPage() {
  const { charities, isLoading, refetch } = useCharities();
  const { coins } = useLatestCoins(500);
  const ethUsd = useEthUsd();
  const { isConnected } = useAccount();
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
            Every donation is recorded on-chain. When a charity has a connected address, the contract pays it directly. Until
            then, its donations are held in the contract, where nobody can touch them, and sent as soon as its address is connected.
          </p>
        </div>
        <dl className="stats">
          <div><dt>Total donated</dt><dd className="up">{fmtEth(total, 5)} ETH</dd></div>
          <div><dt>Already sent</dt><dd>{fmtEth(sent, 5)} ETH</dd></div>
          <div><dt>Held on-chain</dt><dd>{fmtEth(held, 5)} ETH</dd></div>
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
                c.held > 0n && charityStatus(c) !== "pending" && isConnected ? (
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
          <h2>Paid live</h2>
          <p>The charity has a Robinhood Chain wallet. Its share of every trade lands there instantly.</p>
        </div>
        <div>
          <h2>Paid in SOL</h2>
          <p>The charity receives on Solana (through Donate.gg). Its donations are grouped and sent as SOL in daily batches through Relay, which keeps fees low.</p>
        </div>
        <div>
          <h2>Held on-chain</h2>
          <p>No address yet. Donations wait in the contract. Connecting an address takes 48 hours and is public.</p>
        </div>
      </div>
    </div>
  );
}
