"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAccount, useBalance, useConnect, useDisconnect, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, robinhood } from "@/lib/config";
import { useCharities, useEthUsd, useRewards } from "@/lib/hooks";
import { charityMeta } from "@/lib/charities";
import { CharityLogo } from "./CharityCard";
import { errMsg, eth2usd, fmtEth, fmtUsd, short } from "@/lib/utils";

export default function Header() {
  const path = usePathname();
  const links = [
    { href: "/", label: "Coins" },
    { href: "/create", label: "Create" },
    { href: "/leaderboard", label: "Leaderboard" },
    { href: "/associations", label: "Charities" },
    { href: "/faq", label: "FAQ" },
  ];
  return (
    <>
      <header className="header">
        <div className="wrap">
          <Link href="/" className="brand" aria-label="Obsyd, home">
            <img src="/logo.svg" alt="" className="brand-heart" />
            <span className="mark">OBSYD</span>
            <span className="brand-sub">on Robinhood Chain</span>
          </Link>
          <nav className="nav">
            {links.map((l) =>
              l.href === "/associations" ? (
                <CharitiesMenu key={l.href} active={path === l.href} />
              ) : (
                <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
                  {l.label}
                </Link>
              )
            )}
          </nav>
          <ConnectButton full />
        </div>
      </header>
    </>
  );
}

/** Photo de profil anonyme (silhouette neutre), identique pour tous les wallets. */
function CharitiesMenu({ active }: { active: boolean }) {
  const { charities } = useCharities();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div className="dd" ref={ref} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button className={`dd-trigger${active ? " active" : ""}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Charities <span className={`chev${open ? " up" : ""}`}>▾</span>
      </button>
      {open && (
        <div className="dd-menu">
          {charities.map((c, i) =>
            c.active ? (
              <Link key={i} href={`/associations#charity-${i}`} className="dd-item" onClick={() => setOpen(false)}>
                <CharityLogo name={c.name} id={i} size={36} />
                <span>
                  <b>{c.name}</b>
                  <span className="dd-sub">{charityMeta(c.name, i).category} · {fmtEth(c.donated, 4)} ETH donated</span>
                </span>
              </Link>
            ) : null
          )}
          {charities.length === 0 && <div className="dd-empty">No charities yet.</div>}
          <Link href="/associations" className="dd-all" onClick={() => setOpen(false)}>
            See all charities <span>↗</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export function WalletDot({ size = 22 }: { address?: string; size?: number }) {
  return (
    <svg className="anon" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="anon-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d6e6f5" />
          <stop offset="1" stopColor="#b5cde4" />
        </linearGradient>
        <linearGradient id="anon-fg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#eaf3fb" />
        </linearGradient>
        <clipPath id="anon-clip"><circle cx="20" cy="20" r="20" /></clipPath>
      </defs>
      <g clipPath="url(#anon-clip)">
        <rect width="40" height="40" fill="url(#anon-bg)" />
        <circle cx="20" cy="15.5" r="7" fill="url(#anon-fg)" />
        <path d="M5 40c0-8.8 6.7-14.5 15-14.5S35 31.2 35 40z" fill="url(#anon-fg)" />
      </g>
      <circle cx="20" cy="20" r="19.5" fill="none" stroke="rgba(11,42,74,.08)" />
    </svg>
  );
}

export function ConnectButton({ full }: { full?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const bal = useBalance({ address, chainId: robinhood.id, query: { enabled: !!address, refetchInterval: 12_000 } });
  const ethUsd = useEthUsd();
  const rewards = useRewards();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [open, setOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [toast, setToast] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  async function claim() {
    setClaiming(true);
    try {
      const hash = await writeContractAsync({ address: LAUNCHPAD as `0x${string}`, abi: launchpadAbi, functionName: "claimRewards", chainId: robinhood.id });
      await client!.waitForTransactionReceipt({ hash });
      setToast({ t: "ok", m: `${fmtEth(rewards.claimable, 6)} ETH of creator rewards sent to your wallet.` });
      rewards.refetch();
      bal.refetch();
    } catch (e) {
      setToast({ t: "err", m: errMsg(e) });
    } finally {
      setClaiming(false);
    }
  }

  if (!mounted) return <button className="btn">Connect</button>;

  if (!isConnected) {
    const c = connectors[0];
    return (
      <button
        className="btn primary sm"
        disabled={isPending}
        onClick={() => {
          if (!c || !(window as unknown as { ethereum?: unknown }).ethereum) {
            alert("Install a wallet (MetaMask, Rabby or Robinhood Wallet) to continue.");
            return;
          }
          connect({ connector: c, chainId: robinhood.id });
        }}
      >
        {isPending ? "Connecting…" : "Connect wallet"}
      </button>
    );
  }

  if (chainId !== robinhood.id) {
    return (
      <button className="btn primary sm" onClick={() => switchChain({ chainId: robinhood.id })}>
        Switch to Robinhood Chain
      </button>
    );
  }

  if (!full) {
    return (
      <span className="pill">
        <WalletDot address={address!} />
        <span className="mono">{short(address)}</span>
      </span>
    );
  }

  return (
    <div className="hdr-right">
      {LAUNCHPAD && (
        <span className="pill rewards" title="Creator rewards: your share of the fees on the coins you created">
          <Link href={`/profile/${address}`} className="rw-pfp" aria-label="Your creator profile">
            <WalletDot size={26} />
          </Link>
          <span className="k">Creator rewards</span>
          <span className="mono">{fmtEth(rewards.claimable, 5)} ETH</span>
          <button disabled={claiming || rewards.claimable === 0n} onClick={claim}>
            {claiming ? "…" : "Claim"}
          </button>
        </span>
      )}
      <span className="pill bal">
        <span className="k">Balance</span>
        <span className="mono">{bal.data ? fmtEth(bal.data.value, 4) : "…"} ETH</span>
        {ethUsd > 0 && bal.data && <span className="dim mono">{fmtUsd(eth2usd(bal.data.value, ethUsd))}</span>}
      </span>
      <div style={{ position: "relative" }} ref={menuRef}>
        <button className="pill" style={{ cursor: "pointer", alignItems: "center" }} onClick={() => setOpen((o) => !o)}>
          <WalletDot address={address!} />
          <span className="mono">{short(address)}</span>
          <span className="dim">▾</span>
        </button>
        {open && (
          <div className="menu">
            <Link href={`/profile/${address}`} onClick={() => setOpen(false)}>My profile</Link>
            <Link href="/create" onClick={() => setOpen(false)}>Create a coin</Link>
            <button onClick={() => { navigator.clipboard.writeText(address!); setOpen(false); }}>Copy address</button>
            <button onClick={() => { disconnect(); setOpen(false); }}>Disconnect</button>
          </div>
        )}
      </div>
      {toast && <div className={`toast ${toast.t}`}>{toast.m}</div>}
    </div>
  );
}
