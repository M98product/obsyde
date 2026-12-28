import type { Metadata, Viewport } from "next";
import { App } from "@/components/app";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource-variable/instrument-sans/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Obsyd: invest in the dev, not in every launch", template: "%s · Obsyd" },
  description: "One dev coin per dev, paired with every coin they ship next. Devs: connect X, launch yours, track every fee and every wallet.",
  openGraph: { type: "website", siteName: "Obsyd", title: "Obsyd: invest in the dev, not in every launch", description: "One dev coin per dev, paired with every coin they ship next." },
  twitter: { card: "summary", site: "@Obsydb" },
};
export const viewport: Viewport = { themeColor: "#1d191f", colorScheme: "dark" };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><App>{children}</App></body>
    </html>
  );
}
