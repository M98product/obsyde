"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { robinhood } from "@/lib/config";
import { fmtEth, short } from "@/lib/utils";

export default function Header() {
  const path = usePathname();
  const links = [
    { href: "/", label: "Coins" },
    { href: "/create", label: "Créer un coin" },
    { href: "/associations", label: "Associations" },
  ];
  return (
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
        <ConnectButton />
      </div>
    </header>
  );
}

export function ConnectButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const bal = useBalance({ address, chainId: robinhood.id, query: { enabled: !!address } });

  if (!mounted) return <button className="btn">Connecter</button>;

  if (!isConnected) {
    const c = connectors[0];
    return (
      <button
        className="btn primary"
        disabled={isPending}
        onClick={() => {
          if (!c || typeof window === "undefined" || !(window as unknown as { ethereum?: unknown }).ethereum) {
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

  return (
    <button className="btn" onClick={() => disconnect()} title="Se déconnecter">
      <span className="mono lime">{bal.data ? fmtEth(bal.data.value, 4) : "…"} ETH</span>
      <span className="mono muted">{short(address)}</span>
    </button>
  );
}
