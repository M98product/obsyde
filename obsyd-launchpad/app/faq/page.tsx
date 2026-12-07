"use client";
import Link from "next/link";
import { useState } from "react";

type QA = { q: string; a: React.ReactNode };
const SECTIONS: { title: string; items: QA[] }[] = [
  {
    title: "The basics",
    items: [
      {
        q: "What is Obsyd?",
        a: (
          <>
            Obsyd is a memecoin launchpad on Robinhood Chain where every trade gives back. Anyone can launch a coin in a minute and
            pick a charity. Part of the trading fee on every buy and sell goes to that charity, and the rest goes to the coin&apos;s creator.
          </>
        ),
      },
      {
        q: "Which blockchain does it run on?",
        a: <>Robinhood Chain (chain ID 4663). You pay in ETH, and you need a little ETH on Robinhood Chain for gas.</>,
      },
      {
        q: "Which wallet do I need?",
        a: <>Any browser wallet such as MetaMask, Rabby or Coinbase Wallet. Click “Connect” at the top right and approve the switch to Robinhood Chain.</>,
      },
    ],
  },
  {
    title: "Fees & donations",
    items: [
      {
        q: "How do the fees work?",
        a: (
          <>
            The creator chooses a fee between <b>0.5% and 2%</b> when launching the coin. It is charged on every buy and every sell on
            the bonding curve. By default the fee is split <b>50% to the charity</b> and <b>50% to the creator</b>. Obsyd takes no
            platform cut by default.
          </>
        ),
      },
      {
        q: "Can you show an example?",
        a: (
          <>
            On a coin with a 2% fee, a 1 ETH buy pays 0.02 ETH in fees: <b>0.01 ETH</b> goes to the charity and <b>0.01 ETH</b> to the
            creator.
          </>
        ),
      },
      {
        q: "How does the money reach the charity?",
        a: (
          <>
            The charity&apos;s share is sent on-chain, on every trade, to the public Obsyd donation wallet. The Obsyd team then forwards
            it to each charity&apos;s official Solana address on Donate.gg. Both the donation wallet and the charities&apos; addresses
            are public, so anyone can check that everything is passed on. Totals per charity are shown on the{" "}
            <Link href="/associations">Charities</Link> page.
          </>
        ),
      },
      {
        q: "Which charities can I choose?",
        a: (
          <>
            Right now: Lung Cancer Foundation of America (health research), La Senda Verde (wildlife sanctuary in Bolivia) and
            SAVE THE FROGS! (amphibian conservation). More will be added over time.
          </>
        ),
      },
      {
        q: "Are the charities partners of Obsyd?",
        a: (
          <>
            They are registered charities that accept crypto donations through Donate.gg. Obsyd sends them donations, but this does not
            mean they endorse Obsyd or any coin launched on it.
          </>
        ),
      },
      {
        q: "Can the split be changed later?",
        a: (
          <>
            The contract always keeps at least 30% of the fee for the charity, and at most 30% for the platform. These limits are
            written in the contract and cannot be bypassed.
          </>
        ),
      },
    ],
  },
  {
    title: "Creating a coin",
    items: [
      {
        q: "How much does it cost to launch a coin?",
        a: <>Launching is free: you only pay the network gas. You can also buy some of your own coin at launch (“Buy first”), which is optional.</>,
      },
      {
        q: "What do I need to launch?",
        a: <>A name, a ticker, a square image (max 2 MB), a charity and your fee. A description and your X, Telegram or website links are optional.</>,
      },
      {
        q: "How do I get my creator rewards?",
        a: (
          <>
            Your share of the fees builds up on every trade. Click the rewards pill at the top of the site (or open your profile) and
            press “Claim” to send them to your wallet, any time.
          </>
        ),
      },
    ],
  },
  {
    title: "Trading & the bonding curve",
    items: [
      {
        q: "What is the bonding curve?",
        a: (
          <>
            Each coin has 1 billion tokens. About 793 million are sold on a bonding curve: the price goes up as people buy and down as
            they sell, so there is always liquidity. The progress bar on each coin shows how close it is to completing.
          </>
        ),
      },
      {
        q: "What happens when the curve completes?",
        a: (
          <>
            Once about 4.25 ETH has been raised, the coin graduates: anyone can press “Migrate” and the ETH plus 200 million tokens are
            added to a Uniswap V2 pool on Robinhood Chain. The LP tokens are burned, so the liquidity can never be pulled. Leftover
            tokens are burned too.
          </>
        ),
      },
      {
        q: "Can I send my tokens to another wallet before migration?",
        a: (
          <>
            No. Before migration, tokens can only be bought and sold on Obsyd. Transfers open automatically as soon as the coin moves to
            Uniswap.
          </>
        ),
      },
      {
        q: "Can the creator rug?",
        a: (
          <>
            The creator never holds the liquidity: it sits in the contract during the curve, then in a Uniswap pool whose LP tokens are
            burned. A creator can still sell coins they bought, like anyone else, so the price can drop. Memecoins are very risky.
          </>
        ),
      },
    ],
  },
  {
    title: "Safety",
    items: [
      {
        q: "Is the contract safe?",
        a: (
          <>
            The contract is public on Robinhood Chain, so anyone can read it on the block explorer. Sensitive settings, such as changing
            where donations go, have a 48-hour delay before they take effect, so changes are visible in advance. The contract has not
            been audited by a third party.
          </>
        ),
      },
      {
        q: "Is this financial advice?",
        a: <>No. Memecoins are highly speculative and can lose all their value. Only put in what you can afford to lose.</>,
      },
    ],
  },
];

export default function FAQPage() {
  const [open, setOpen] = useState<string | null>("0-0");
  return (
    <div className="wrap page faq">
      <div className="faq-head">
        <span className="faq-kicker">FAQ</span>
        <h1>Questions? We&apos;ve got answers.</h1>
        <p className="lede">Everything about launching, trading and how every trade gives back.</p>
      </div>
      {SECTIONS.map((s, si) => (
        <section key={s.title} className="faq-sec">
          <h2>{s.title}</h2>
          <div className="faq-list">
            {s.items.map((it, ii) => {
              const id = `${si}-${ii}`;
              const isOpen = open === id;
              return (
                <div key={id} className="faq-item panel" data-open={isOpen ? "1" : undefined}>
                  <button className="faq-q" onClick={() => setOpen(isOpen ? null : id)} aria-expanded={isOpen}>
                    <span>{it.q}</span>
                    <i aria-hidden>+</i>
                  </button>
                  <div className="faq-a">
                    <div>
                      <p>{it.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <div className="faq-cta panel">
        <div>
          <h3>Ready to launch?</h3>
          <p className="muted">Pick a name, pick a cause, and every trade gives back.</p>
        </div>
        <Link href="/create" className="btn primary">Create a coin</Link>
      </div>
    </div>
  );
}
