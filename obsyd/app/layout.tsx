import type { Metadata, Viewport } from "next";
import { App } from "@/components/app";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Obsyd: invest in the dev, not in every launch", template: "%s · Obsyd" },
  description: "One dev coin per dev, paired with every coin they ship next. Devs: connect X, launch yours, track every fee and every wallet.",
  openGraph: { type: "website", siteName: "Obsyd", title: "Obsyd: invest in the dev, not in every launch", description: "One dev coin per dev, paired with every coin they ship next." },
  twitter: { card: "summary" },
};
export const viewport: Viewport = { themeColor: "#3f3941", colorScheme: "dark" };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Instrument+Sans:wght@400;500;600&display=swap" />
      </head>
      <body><App>{children}</App></body>
    </html>
  );
}
