import { defineChain } from "viem";

export const robinhood = defineChain({
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.NEXT_PUBLIC_RPC_URL || "https://rpc.mainnet.chain.robinhood.com"] },
  },
  blockExplorers: {
    default: { name: "Blockscout", url: "https://robinhoodchain.blockscout.com" },
  },
});

export const LAUNCHPAD = (process.env.NEXT_PUBLIC_LAUNCHPAD_ADDRESS || "") as `0x${string}` | "";
export const LAUNCHPAD_BLOCK = BigInt(process.env.NEXT_PUBLIC_LAUNCHPAD_BLOCK || "0");

// Uniswap V2 Router02 sur Robinhood Chain (docs Uniswap) — à vérifier sur Blockscout avant le déploiement
export const DEFAULT_ROUTER = "0x89e5db8b5aa49aa85ac63f691524311aeb649eba";

export const TOTAL_SUPPLY = 1_000_000_000;
export const CURVE_SUPPLY = 793_100_000n * 10n ** 18n;

export const explorer = (path: string) => `${robinhood.blockExplorers.default.url}/${path}`;
