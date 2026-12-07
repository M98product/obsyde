import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import Header from "@/components/Header";
import ScrollFX from "@/components/ScrollFX";

export const metadata: Metadata = {
  title: "Obsyd — the launchpad that gives",
  description:
    "Launch a coin on Robinhood Chain. Creators pick their fee, and part of every trade goes straight to the charity they chose.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Montserrat:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>
          <Header />
          <ScrollFX />
          <main>{children}</main>
          <footer className="footer">
            <span>Obsyd, the charity launchpad on Robinhood Chain.</span>
            <span>Liquidity migrates to Uniswap V2. LP tokens are burned. <a href="/faq">FAQ</a></span>
            <span className="right">Memecoins are highly risky. Only put in what you can afford to lose.</span>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
