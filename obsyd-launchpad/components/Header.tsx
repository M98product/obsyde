"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAccount, useBalance, useConnect, useDisconnect, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { launchpadAbi } from "@/lib/abi";
import { LAUNCHPAD, robinhood } from "@/lib/config";
import { useEthUsd, useRewards } from "@/lib/hooks";
import { addrHue, errMsg, eth2usd, fmtEth, fmtUsd, short } from "@/lib/utils";
import Ticker from "./Ticker";

export default function Header() {
  const path = usePathname();
  const links = [
    { href: "/", label: "Coins" },
    { href: "/create", label: "Créer" },
    { href: "/leaderboard", label: "Classement" },
    { href: "/associations", label: "Associations" },
  ];
  return (
    <>
      <Ticker />
      <header className="header">
        <div className="wrap">
          <Link href="/" className="brand">
            <img src="/logo.svg" alt="" />
            Obsyd
          </Link>
          <nav className="nav">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
                {l.label}
              </Link>
            ))}
          </nav>
          <ConnectButton full />
        </div>
      </header>
    </>
  );
}

export function WalletDot({ address, size = 22 }: { address: string; size?: number }) {
  const h = addrHue(address);
  return (
    <span
      className="wallet-dot"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(from ${h}deg, hsl(${h} 90% 60%), hsl(${(h + 90) % 360} 90% 55%), hsl(${(h + 200) % 360} 80% 45%), hsl(${h} 90% 60%))`,
      }}
    />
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
      setToast({ t: "ok", m: `${fmtEth(rewards.claimable, 6)} ETH de creator rewards envoyés dans ton wallet.` });
      rewards.refetch();
      bal.refetch();
    } catch (e) {
      setToast({ t: "err", m: errMsg(e) });
    } finally {
      setClaiming(false);
    }
  }

  if (!mounted) return <button className="btn">Connecter</button>;

  if (!isConnected) {
    const c = connectors[0];
    return (
      <button
        className="btn primary"
        disabled={isPending}
        onClick={() => {
          if (!c || !(window as unknown as { ethereum?: unknown }).ethereum) {
            alert("Installe un wallet (MetaMask, Rabby ou Robinhood Wallet) pour continuer.");
            return;
          }
          connect({ connector: c, chainId: robinhood.id });
        }}
      >
        {isPending ? "Connexion…" : "Connecter le wallet"}
      </button>
    );
  }

  if (chainId !== robinhood.id) {
    return (
      <button className="btn primary" onClick={() => switchChain({ chainId: robinhood.id })}>
        Passer sur Robinhood Chain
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
        <span className="pill rewards" title="Creator rewards : ta part des frais sur les coins que tu as créés">
          <span className="k">Rewards</span>
          <span className="mono lime">{fmtEth(rewards.claimable, 5)} ETH</span>
          <button disabled={claiming || rewards.claimable === 0n} onClick={claim}>
            {claiming ? "…" : "Claim"}
          </button>
        </span>
      )}
      <span className="pill bal">
        <span className="k">Solde</span>
        <span className="mono">{bal.data ? fmtEth(bal.data.value, 4) : "…"} ETH</span>
        {ethUsd > 0 && bal.data && <span className="dim mono">{fmtUsd(eth2usd(bal.data.value, ethUsd))}</span>}
      </span>
      <div style={{ position: "relative" }} ref={menuRef}>
        <button className="pill" style={{ cursor: "pointer" }} onClick={() => setOpen((o) => !o)}>
          <WalletDot address={address!} />
          <span className="mono">{short(address)}</span>
          <span className="dim">▾</span>
        </button>
        {open && (
          <div className="menu">
            <Link href={`/profile/${address}`} onClick={() => setOpen(false)}>Mon profil</Link>
            <Link href="/create" onClick={() => setOpen(false)}>Créer un coin</Link>
            <button onClick={() => { navigator.clipboard.writeText(address!); setOpen(false); }}>Copier l&apos;adresse</button>
            <button onClick={() => { disconnect(); setOpen(false); }}>Se déconnecter</button>
          </div>
        )}
      </div>
      {toast && <div className={`notice ${toast.t} toast`}>{toast.m}</div>}
    </div>
  );
}
