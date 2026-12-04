"use client";
import { useEffect, useState } from "react";
import { formatEther, isAddress } from "viem";
import { useAccount, usePublicClient, useReadContract, useWalletClient, useWriteContract } from "wagmi";
import { ConnectButton } from "@/components/Header";
import { launchpadAbi, launchpadBytecode } from "@/lib/abi";
import { DEFAULT_ROUTER, LAUNCHPAD, explorer, robinhood } from "@/lib/config";
import { useCharities, useShares } from "@/lib/hooks";
import { errMsg, short } from "@/lib/utils";

type Msg = { t: "ok" | "err"; m: string } | null;

export default function AdminPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { address, isConnected, chainId } = useAccount();
  if (!mounted) return null;

  return (
    <div className="wrap" style={{ maxWidth: 860, paddingTop: 44 }}>
      <div className="label">Admin</div>
      <h1 style={{ fontSize: 36, letterSpacing: "-.01em", margin: "10px 0 24px" }}>Launchpad admin</h1>
      {!isConnected || chainId !== robinhood.id ? (
        <div className="panel pad">
          <p className="muted" style={{ marginBottom: 14 }}>Connect the owner wallet on Robinhood Chain.</p>
          <div style={{ display: "flex" }}><ConnectButton /></div>
        </div>
      ) : !LAUNCHPAD ? (
        <Deploy />
      ) : (
        <Manage me={address!} />
      )}
    </div>
  );
}

function Deploy() {
  const { address } = useAccount();
  const { data: wallet } = useWalletClient();
  const client = usePublicClient();
  const [platform, setPlatform] = useState("");
  const [router, setRouter] = useState(DEFAULT_ROUTER);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [result, setResult] = useState<{ address: string; block: string } | null>(null);

  async function deploy() {
    setMsg(null);
    const pw = platform.trim() || address!;
    if (!isAddress(pw)) return setMsg({ t: "err", m: "Invalid platform address." });
    if (router && !isAddress(router)) return setMsg({ t: "err", m: "Invalid router address." });
    setBusy(true);
    try {
      // check the router responds (factory + WETH)
      if (router) {
        const [f, w] = await Promise.all([
          client!.readContract({ address: router as `0x${string}`, abi: routerAbi, functionName: "factory" }),
          client!.readContract({ address: router as `0x${string}`, abi: routerAbi, functionName: "WETH" }),
        ]);
        setMsg({ t: "ok", m: `Router OK — factory ${short(f)}, WETH ${short(w)}. Confirm the deployment in your wallet…` });
      }
      const hash = await wallet!.deployContract({
        abi: launchpadAbi,
        bytecode: launchpadBytecode,
        args: [pw as `0x${string}`, (router || "0x0000000000000000000000000000000000000000") as `0x${string}`],
        chain: robinhood,
        account: address!,
      });
      setMsg({ t: "ok", m: "Deployment sent…" });
      const rc = await client!.waitForTransactionReceipt({ hash });
      if (!rc.contractAddress) throw new Error("Deployment failed.");
      setResult({ address: rc.contractAddress, block: rc.blockNumber.toString() });
      setMsg(null);
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel pad">
      <h3 style={{ marginBottom: 6 }}>1. Deploy the contract</h3>
      <p className="muted" style={{ fontSize: 14, lineHeight: 1.55, marginBottom: 18 }}>
        The connected wallet becomes the launchpad owner (it adds the charities). Cost: gas only.
      </p>
      <div className="field">
        <label>Wallet that receives the platform share, if any (empty = your connected wallet)</label>
        <input className="input mono" placeholder={address} value={platform} onChange={(e) => setPlatform(e.target.value)} />
      </div>
      <div className="field">
        <label>Uniswap V2 Router02 on Robinhood Chain</label>
        <input className="input mono" value={router} onChange={(e) => setRouter(e.target.value)} />
        <span className="dim" style={{ fontSize: 12 }}>
          Address from the Uniswap docs. Check it on{" "}
          <a className="lime" href={explorer(`address/${router}`)} target="_blank" rel="noreferrer">Blockscout</a> before deploying.
        </span>
      </div>
      {msg && <div className={`notice ${msg.t}`} style={{ marginBottom: 14 }}>{msg.m}</div>}
      {result ? (
        <div className="notice ok" style={{ lineHeight: 1.8 }}>
          Contract deployed ✅<br />
          Add these two variables in Vercel (Settings → Environment Variables), then redeploy:
          <pre className="mono" style={{ marginTop: 8, color: "var(--text)", whiteSpace: "pre-wrap", userSelect: "all" }}>
{`NEXT_PUBLIC_LAUNCHPAD_ADDRESS=${result.address}
NEXT_PUBLIC_LAUNCHPAD_BLOCK=${result.block}`}
          </pre>
        </div>
      ) : (
        <button className="btn primary big full" disabled={busy || !wallet} onClick={deploy}>
          {busy ? "Deploying…" : "Deploy ObsydLaunchpad"}
        </button>
      )}
    </div>
  );
}

const routerAbi = [
  { type: "function", name: "factory", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "WETH", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

function Manage({ me }: { me: `0x${string}` }) {
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { charities, refetch } = useCharities();
  const ownerQ = useReadContract({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "owner" });
  const platformQ = useReadContract({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "platformWallet" });
  const factoryQ = useReadContract({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "v2Factory" });
  const pendingQ = useReadContract({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "pendingPayouts", args: [me] });
  const isOwner = (ownerQ.data as string | undefined)?.toLowerCase() === me.toLowerCase();

  const shares = useShares();
  const [cs, setCs] = useState("");
  const [ps, setPs] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [wallet, setWallet] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  async function send(fn: () => Promise<`0x${string}`>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      const hash = await fn();
      await client!.waitForTransactionReceipt({ hash });
      setMsg({ t: "ok", m: ok });
      refetch();
      pendingQ.refetch();
    } catch (e) {
      setMsg({ t: "err", m: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }

  const base = { address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, chainId: robinhood.id } as const;
  const pending = (pendingQ.data as bigint | undefined) ?? 0n;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="panel pad">
        <div className="kv"><span>Contract</span><span><a href={explorer(`address/${LAUNCHPAD}`)} target="_blank" rel="noreferrer">{LAUNCHPAD} ↗</a></span></div>
        <div className="kv"><span>Owner</span><span>{short(ownerQ.data as string)} {isOwner ? "(you)" : ""}</span></div>
        <div className="kv"><span>Platform wallet</span><span>{short(platformQ.data as string)}</span></div>
        <div className="kv"><span>Uniswap V2 factory</span><span>{short(factoryQ.data as string) || "not set"}</span></div>
        {pending > 0n && (
          <button className="btn" style={{ marginTop: 10 }} disabled={busy}
            onClick={() => send(() => writeContractAsync({ ...base, functionName: "withdrawPending" }), "Withdrawal done.")}>
            Withdraw {formatEther(pending)} pending ETH
          </button>
        )}
      </div>

      {msg && <div className={`notice ${msg.t}`}>{msg.m}</div>}

      {!isOwner ? (
        <div className="notice">This wallet is not the launchpad owner.</div>
      ) : (
        <>
          <div className="panel pad">
            <h3 style={{ marginBottom: 14 }}>Add a charity</h3>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 16 }}>
              Only add charities that have agreed and given you their own receiving address
              on Robinhood Chain (or through a service like The Giving Block).
            </p>
            <div className="field"><label>Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="field"><label>Website</label><input className="input" placeholder="https://" value={website} onChange={(e) => setWebsite(e.target.value)} /></div>
            <div className="field"><label>Charity wallet</label><input className="input mono" placeholder="0x…" value={wallet} onChange={(e) => setWallet(e.target.value)} /></div>
            <button className="btn primary" disabled={busy || !name || !isAddress(wallet)}
              onClick={() => send(() => writeContractAsync({ ...base, functionName: "addCharity", args: [name, website, wallet as `0x${string}`] }), `${name} added.`).then(() => { setName(""); setWebsite(""); setWallet(""); })}>
              Add
            </button>
          </div>

          <div className="panel pad">
            <h3 style={{ marginBottom: 6 }}>Fee split (new coins)</h3>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 14 }}>
              Currently: {shares.charityShare / 100}% of fees → charity, {shares.platformShare / 100}% → platform,
              the rest → creator. Minimum 30% for the charity, maximum 30% for the platform. Existing coins keep their split.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 10, alignItems: "end" }}>
              <div className="field" style={{ marginBottom: 0 }}><label>% charity</label><input className="input mono" placeholder={String(shares.charityShare / 100)} value={cs} onChange={(e) => setCs(e.target.value)} /></div>
              <div className="field" style={{ marginBottom: 0 }}><label>% platform</label><input className="input mono" placeholder={String(shares.platformShare / 100)} value={ps} onChange={(e) => setPs(e.target.value)} /></div>
              <button className="btn primary" disabled={busy || (!cs && !ps)}
                onClick={() => {
                  const c = Math.round(Number((cs || String(shares.charityShare / 100)).replace(",", ".")) * 100);
                  const p = Math.round(Number((ps || String(shares.platformShare / 100)).replace(",", ".")) * 100);
                  send(() => writeContractAsync({ ...base, functionName: "setShares", args: [BigInt(c), BigInt(p)] }), "Split updated.").then(() => { setCs(""); setPs(""); });
                }}>Save</button>
            </div>
          </div>

          <div className="panel pad">
            <h3 style={{ marginBottom: 14 }}>Charities ({charities.length})</h3>
            {charities.length === 0 && <p className="muted">None yet.</p>}
            {charities.map((c, i) => (
              <div key={i} className="row" style={{ padding: "12px 0", borderTop: i ? "1px solid var(--line)" : 0 }}>
                <div style={{ minWidth: 0 }}>
                  <b>{c.name}</b> {!c.active && <span className="chip gray">inactive</span>}
                  <div className="dim mono" style={{ fontSize: 12 }}>{short(c.wallet)} · {formatEther(c.donated)} ETH received</div>
                </div>
                <button className="btn" disabled={busy}
                  onClick={() => send(() => writeContractAsync({ ...base, functionName: "updateCharity", args: [BigInt(i), c.name, c.website, c.wallet, !c.active] }), "Updated.")}>
                  {c.active ? "Disable" : "Enable"}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
