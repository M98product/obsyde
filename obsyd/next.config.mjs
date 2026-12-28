/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The pump.fun SDK and its Solana dependencies run on the server as they are.
  serverExternalPackages: ["@pump-fun/pump-sdk", "@coral-xyz/anchor", "@solana/spl-token"],
  images: { unoptimized: true },
};
export default nextConfig;
