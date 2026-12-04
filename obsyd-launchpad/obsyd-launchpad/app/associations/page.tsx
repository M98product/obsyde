"use client";
import { useState } from "react";
import { formatEther } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, explorer, robinhood } from "@/lib/config";
import { useCharities, useEthUsd, useLatestCoins } from "@/lib/hooks";
import { bytes32ToSolana, charityStatus, errMsg, fmtEth, fmtUsd, short } from "@/lib/utils";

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
  const usd = (v: bigint) => (ethUsd ? fmtUsd(Number(formatEther(v)) * ethUsd) : "");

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
        <div style={{ overflowX: "auto" }}>
          <table className="rows">
            <thead>
              <tr>
                <th>Charity</th>
                <th>Status</th>
                <th className="r">Donated</th>
                <th className="r hide-sm">Held</th>
                <th className="r hide-sm">Coins</th>
                <th className="r" />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const st = charityStatus(c);
                return (
                  <tr key={c.id}>
                    <td>
                      <div className="who-cell">
                        <div className="avatar sm">♥</div>
                        <div>
                          <div className="name">{c.name}</div>
                          <div className="sub">
                            {c.website ? <a href={c.website} target="_blank" rel="noreferrer">{c.website.replace(/^https?:\/\//, "")} ↗</a> : "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {st === "live" && (
                        <span className="badge" title="Donations are sent on every trade">
                          <span className="dot" />Paid live · <a href={explorer(`address/${c.wallet}`)} target="_blank" rel="noreferrer">{short(c.wallet)}</a>
                        </span>
                      )}
                      {st === "solana" && <span className="badge">Paid on Solana · {short(bytes32ToSolana(c.solana))}</span>}
                      {st === "pending" && <span className="badge" style={{ color: "var(--muted)" }}>Held on-chain until connected</span>}
                    </td>
                    <td className="r up">
                      {fmtEth(c.donated, 6)} ETH
                      {ethUsd > 0 && <div className="dim" style={{ fontSize: "0.8rem" }}>{usd(c.donated)}</div>}
                    </td>
                    <td className="r hide-sm">{fmtEth(c.held, 6)} ETH</td>
                    <td className="r hide-sm">{c.coins}</td>
                    <td className="r">
                      {c.held > 0n && st !== "pending" && isConnected && (
                        <button className="btn sm" disabled={busy !== null} onClick={() => release(c.id)}>
                          {busy === c.id ? "Sending…" : "Send now"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="how" style={{ marginTop: "3rem", border: "1px solid var(--edge)", borderRadius: "var(--r-m)" }}>
        <div>
          <h2>Paid live</h2>
          <p>The charity has a Robinhood Chain wallet. Its share of every trade lands there instantly.</p>
        </div>
        <div>
          <h2>Paid on Solana</h2>
          <p>The charity receives on Solana. Its donations are grouped and bridged in batches, which keeps fees low.</p>
        </div>
        <div>
          <h2>Held on-chain</h2>
          <p>No address yet. Donations wait in the contract. Connecting an address takes 48 hours and is public.</p>
        </div>
      </div>
    </div>
  );
}
