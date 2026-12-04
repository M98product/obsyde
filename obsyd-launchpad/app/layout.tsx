import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Obsyd — le launchpad qui donne",
  description:
    "Lance un coin sur Robinhood Chain. 1 % de frais par trade : la moitié part directement à l'association choisie par le créateur.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>
          <Header />
          <main>{children}</main>
          <footer className="footer">
            <div className="wrap">
              <span>© Obsyd — launchpad caritatif sur Robinhood Chain</span>
              <span>Les memecoins sont très risqués. Ne mets que ce que tu peux perdre.</span>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
