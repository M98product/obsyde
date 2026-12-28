import { readFileSync } from "node:fs";
// The official coin of the site: the first Solana address found in CA.txt. Nothing there: no coin yet.
let CA = "";
try { CA = /(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{32,44}(?![1-9A-HJ-NP-Za-km-z])/.exec(readFileSync(new URL("./CA.txt", import.meta.url), "utf8"))?.[0] ?? ""; } catch {}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_CA: CA },
  // The pump.fun SDK and its Solana dependencies run on the server as they are.
  serverExternalPackages: ["@pump-fun/pump-sdk", "@coral-xyz/anchor", "@solana/spl-token"],
  images: { unoptimized: true },
};
export default nextConfig;
