"use client";
import { useEffect, useState } from "react";
import { formatEther, isAddress } from "viem";
import { useAccount, usePublicClient, useReadContract, useReadContracts, useWalletClient, useWriteContract } from "wagmi";
import { ConnectButton } from "@/components/Header";
import { launchpadAbi, launchpadBytecode, solanaBridgeAbi, solanaBridgeBytecode } from "@/lib/abi";
import { DEFAULT_ROUTER, LAUNCHPAD, explorer, robinhood } from "@/lib/config";
import { useCharities, useShares } from "@/lib/hooks";
import type { Charity } from "@/lib/utils";
import { ZERO, ZERO32, bytes32ToSolana, charityStatus, errMsg, fmtEth, short, solanaToBytes32 } from "@/lib/utils";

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
  const [donation, setDonation] = useState("");
  const [router, setRouter] = useState(DEFAULT_ROUTER);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [result, setResult] = useState<{ address: string; block: string } | null>(null);

  async function deploy() {
    setMsg(null);
    const pw = platform.trim() || address!;
    if (!isAddress(pw)) return setMsg({ t: "err", m: "Invalid platform address." });
    const dw = donation.trim() || address!;
    if (!isAddress(dw)) return setMsg({ t: "err", m: "Invalid donation wallet address." });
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
        args: [pw as `0x${string}`, (router || "0x0000000000000000000000000000000000000000") as `0x${string}`, dw as `0x${string}`],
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
        The connected wallet becomes the launchpad owner. Three Donate.gg charities are added automatically (Lung Cancer Foundation of America, La Senda Verde Animal Refuge, SAVE THE FROGS!). Their share of every trade is sent live to the donation wallet below, and their Solana addresses are shown on the site so anyone can check what you forward. Cost: gas only.
      </p>
      <div className="field">
        <label>Wallet that receives the platform share, if any (empty = your connected wallet)</label>
        <input className="input mono" placeholder={address} value={platform} onChange={(e) => setPlatform(e.target.value)} />
      </div>
      <div className="field">
        <label>Donation wallet: receives the charities&apos; share of every trade, which you then forward to them (empty = your connected wallet)</label>
        <input className="input mono" placeholder={address} value={donation} onChange={(e) => setDonation(e.target.value)} />
        <span className="dim" style={{ fontSize: 12 }}>It can be a brand-new, empty wallet: receiving ETH costs nothing. Only the wallet you are connected with pays the deployment gas.</span>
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
  const [newSol, setNewSol] = useState("");
  const [cs, setCs] = useState("");
  const [ps, setPs] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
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
            <h3 style={{ marginBottom: 6 }}>Add a charity</h3>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 16 }}>
              Its share of every trade goes to the donation wallet, and the site shows its Solana address so everyone can
              check what you forward to it.
            </p>
            <div className="grid2">
              <div className="field"><label>Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div className="field"><label>Website</label><input className="input" placeholder="https://" value={website} onChange={(e) => setWebsite(e.target.value)} /></div>
            </div>
            <div className="field"><label>Charity&apos;s Solana address (for example from Donate.gg)</label><input className="input mono" placeholder="FBQ7…" value={newSol} onChange={(e) => setNewSol(e.target.value)} /></div>
            <button className="btn primary" disabled={busy || !name || (!!newSol.trim() && !solanaToBytes32(newSol))}
              onClick={() => send(() => writeContractAsync({ ...base, functionName: "addCharity", args: [name, website, (newSol.trim() ? solanaToBytes32(newSol)! : ZERO32) as `0x${string}`] }), `${name} added.`).then(() => { setName(""); setWebsite(""); setNewSol(""); })}>
              Add charity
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
            <h3 style={{ marginBottom: 6 }}>Charities ({charities.length})</h3>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 8 }}>
              Connect each charity to a receiving address: a Robinhood Chain wallet (donations sent live) or a Solana
              address (donations sent in batches through the bridge). Every change waits 48 hours before it can be applied, and
              is visible on-chain.
            </p>
            {charities.map((c, i) => (
              <CharityAdmin key={i} id={i} c={c} busy={busy} send={send} base={base} />
            ))}
          </div>

          <BridgeAdmin busy={busy} send={send} base={base} />
        </>
      )}
    </div>
  );
}

type Base = { address: `0x${string}`; abi: typeof launchpadAbi; chainId: number };
type Send = (fn: () => Promise<`0x${string}`>, ok: string) => Promise<void>;

function CharityAdmin({ id, c, busy, send, base }: { id: number; c: Charity; busy: boolean; send: Send; base: Base }) {
  const { writeContractAsync } = useWriteContract();
  const [dest, setDest] = useState("");
  const pendingQ = useReadContract({ ...base, functionName: "pendingDest", args: [BigInt(id)] });
  const pd = pendingQ.data as readonly [`0x${string}`, `0x${string}`, bigint] | undefined;
  const eta = pd ? Number(pd[2]) : 0;
  const ready = eta > 0 && Date.now() / 1000 >= eta;
  const status = charityStatus(c);
  const evm = isAddress(dest.trim());
  const sol = !evm && dest.trim() ? solanaToBytes32(dest) : null;
  const w = (fn: Parameters<typeof writeContractAsync>[0]) => () => writeContractAsync(fn);

  return (
    <div style={{ padding: "1rem 0", borderTop: "1px solid var(--edge)" }}>
      <div className="row">
        <div style={{ minWidth: 0 }}>
          <b>{c.name}</b> {!c.active && <span className="chip">disabled</span>}
          <div className="dim" style={{ fontSize: "0.8rem" }}>
            {status === "live" && <>Live wallet {short(c.wallet)}</>}
            {status === "solana" && <>Solana {short(bytes32ToSolana(c.solana))}</>}
            {status === "pending" && <>No address yet: donations are held in the contract</>}
            {" · "}held {fmtEth(c.held, 6)} ETH · sent {fmtEth(c.released, 6)} ETH
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {c.held > 0n && status !== "pending" && (
            <button className="btn sm" disabled={busy} onClick={() => send(w({ ...base, functionName: "releaseDonations", args: [BigInt(id)] } as never), "Donations sent.")}>Send held</button>
          )}
          <button className="btn sm" disabled={busy}
            onClick={() => send(w({ ...base, functionName: "updateCharity", args: [BigInt(id), c.name, c.website, !c.active] } as never), "Updated.")}>
            {c.active ? "Disable" : "Enable"}
          </button>
        </div>
      </div>
      {eta > 0 ? (
        <div className="notice" style={{ marginTop: 10 }}>
          New address proposed: {pd![0] !== ZERO ? pd![0] : bytes32ToSolana(pd![1])}.{" "}
          {ready ? "The 48-hour delay is over." : `Can be applied after ${new Date(eta * 1000).toLocaleString("en-GB")}.`}
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            <button className="btn sm primary" disabled={busy || !ready} onClick={() => send(w({ ...base, functionName: "applyDestination", args: [BigInt(id)] } as never), "Address connected.").then(() => { pendingQ.refetch(); })}>Apply</button>
            <button className="btn sm" disabled={busy} onClick={() => send(w({ ...base, functionName: "cancelDestination", args: [BigInt(id)] } as never), "Proposal cancelled.").then(() => { pendingQ.refetch(); })}>Cancel</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <input className="input" placeholder="Robinhood Chain wallet (0x…) or Solana address" value={dest} onChange={(e) => setDest(e.target.value)} />
          <button className="btn sm" disabled={busy || (!evm && !sol)}
            onClick={() => send(w({ ...base, functionName: "proposeDestination", args: [BigInt(id), evm ? (dest.trim() as `0x${string}`) : ZERO, evm ? ZERO32 : sol!] } as never), "Address proposed. It can be applied in 48 hours.").then(() => { setDest(""); pendingQ.refetch(); })}>
            Propose
          </button>
        </div>
      )}
    </div>
  );
}

const RELAY_DEPOSITORY = "0x4cd00e387622c35bddb9b4c962c136462338bc31";

function BridgeAdmin({ busy, send, base }: { busy: boolean; send: Send; base: Base }) {
  const { writeContractAsync } = useWriteContract();
  const { address } = useAccount();
  const { data: walletClient } = useWalletClient();
  const client = usePublicClient();
  const { charities } = useCharities();
  const [addr, setAddr] = useState("");
  const [operator, setOperator] = useState("");
  const [deploying, setDeploying] = useState(false);
  const [deployMsg, setDeployMsg] = useState<Msg>(null);
  const [key, setKey] = useState("");
  const q = useReadContracts({
    contracts: [
      { ...base, functionName: "bridge" },
      { ...base, functionName: "pendingBridge" },
      { ...base, functionName: "pendingBridgeEta" },
    ],
  });
  const bridge = q.data?.[0]?.result as `0x${string}` | undefined;
  const pending = q.data?.[1]?.result as string | undefined;
  const eta = Number((q.data?.[2]?.result as bigint | undefined) ?? 0n);
  const hasBridge = !!bridge && bridge !== ZERO;
  const solCharities = charities.filter((c) => c.solana !== ZERO32);
  const bq = useReadContracts({
    contracts: (hasBridge
      ? [
          { address: bridge!, abi: solanaBridgeAbi, functionName: "totalOwed" },
          { address: bridge!, abi: solanaBridgeAbi, functionName: "totalBridged" },
          { address: bridge!, abi: solanaBridgeAbi, functionName: "operator" },
          ...solCharities.map((c) => ({ address: bridge!, abi: solanaBridgeAbi, functionName: "owed", args: [c.solana] }) as const),
        ]
      : []) as never,
    query: { enabled: hasBridge, refetchInterval: 15_000 },
  });
  const r = (i: number) => (bq.data as { result?: unknown }[] | undefined)?.[i]?.result as unknown;

  async function deploy() {
    setDeploying(true);
    setDeployMsg(null);
    try {
      const op = operator.trim() || address!;
      if (!isAddress(op)) throw new Error("Invalid operator address.");
      const hash = await walletClient!.deployContract({
        abi: solanaBridgeAbi,
        bytecode: solanaBridgeBytecode,
        args: [LAUNCHPAD as `0x${string}`, RELAY_DEPOSITORY, op as `0x${string}`],
        chain: robinhood,
        account: address!,
      });
      const rc = await client!.waitForTransactionReceipt({ hash });
      if (!rc.contractAddress) throw new Error("Deployment failed.");
      setAddr(rc.contractAddress);
      setDeployMsg({ t: "ok", m: `Bridge deployed at ${rc.contractAddress}. Now click “Propose” below to connect it (48-hour delay).` });
    } catch (e) {
      setDeployMsg({ t: "err", m: errMsg(e) });
    } finally {
      setDeploying(false);
    }
  }

  return (
    <div className="panel pad">
      <h3 style={{ marginBottom: 6 }}>Solana payouts (via Relay)</h3>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 12 }}>
        For charities connected with a Solana address (for example one given by Donate.gg). Their donations are converted
        to USDC and delivered on Solana through Relay. A daily automatic task does it, as soon as at least the minimum amount
        has built up.
      </p>

      {hasBridge ? (
        <>
          <div className="kv"><span>Bridge contract</span><span><a href={explorer(`address/${bridge}`)} target="_blank" rel="noreferrer">{short(bridge)} ↗</a></span></div>
          <div className="kv"><span>Keeper wallet (operator)</span><span>{short(r(2) as string | undefined)}</span></div>
          <div className="kv"><span>Waiting to be sent</span><span>{fmtEth((r(0) as bigint) ?? 0n, 6)} ETH</span></div>
          <div className="kv"><span>Sent to Solana so far</span><span className="up">{fmtEth((r(1) as bigint) ?? 0n, 6)} ETH</span></div>
          {solCharities.map((c, i) => (
            <div key={c.name} className="kv"><span>· {c.name}</span><span>{fmtEth((r(3 + i) as bigint) ?? 0n, 6)} ETH queued</span></div>
          ))}
          <div className="notice" style={{ marginTop: 12 }}>
            Automatic task: runs every day. To run it now, enter your CRON_SECRET:
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input className="input" type="password" placeholder="CRON_SECRET" value={key} onChange={(e) => setKey(e.target.value)} />
              <a className={`btn sm${key ? "" : " disabled"}`} href={key ? `/api/cron/bridge?key=${encodeURIComponent(key)}` : undefined} target="_blank" rel="noreferrer">Run now</a>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="field">
            <label>Keeper wallet (operator) that sends the payouts. Leave empty to use your connected wallet.</label>
            <input className="input" placeholder={address} value={operator} onChange={(e) => setOperator(e.target.value)} />
          </div>
          {deployMsg && <div className={`notice ${deployMsg.t}`} style={{ marginBottom: 10 }}>{deployMsg.m}</div>}
          <button className="btn primary" disabled={deploying || !walletClient} onClick={deploy}>
            {deploying ? "Deploying…" : "1. Deploy the Solana bridge"}
          </button>
        </>
      )}

      {eta > 0 && (
        <div className="notice" style={{ margin: "12px 0 0" }}>
          Proposed bridge: {short(pending)} · {Date.now() / 1000 >= eta ? "ready to apply" : `can be applied after ${new Date(eta * 1000).toLocaleString("en-GB")}`}
          <div style={{ marginTop: 8 }}>
            <button className="btn sm primary" disabled={busy || Date.now() / 1000 < eta}
              onClick={() => send(() => writeContractAsync({ ...base, functionName: "applyBridge" } as never), "Bridge connected.").then(() => { q.refetch(); })}>Apply</button>
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input className="input" placeholder="Bridge contract (0x…)" value={addr} onChange={(e) => setAddr(e.target.value)} />
        <button className="btn sm" disabled={busy || !isAddress(addr.trim())}
          onClick={() => send(() => writeContractAsync({ ...base, functionName: "proposeBridge", args: [addr.trim() as `0x${string}`] } as never), "Bridge proposed. Apply it in 48 hours.").then(() => { setAddr(""); q.refetch(); })}>{hasBridge ? "Propose a new bridge" : "2. Propose"}</button>
      </div>
    </div>
  );
}
