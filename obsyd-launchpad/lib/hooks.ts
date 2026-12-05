"use client";
import { useEffect, useMemo, useState } from "react";
import { useAccount, usePublicClient, useReadContract, useReadContracts } from "wagmi";
import { parseAbiItem } from "viem";
import { launchpadAbi } from "./abi";
import { LAUNCHPAD, LAUNCHPAD_BLOCK } from "./config";
import type { Charity, Coin, Meta } from "./utils";

const lp = { address: (LAUNCHPAD || undefined) as `0x${string}` | undefined, abi: launchpadAbi } as const;

// ------------------------------------------------------------------ prix ETH
let ethUsdCache = 0;
export function useEthUsd() {
  const [p, setP] = useState(ethUsdCache);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("https://api.coinbase.com/v2/prices/ETH-USD/spot")
        .then((r) => r.json())
        .then((j) => {
          const v = Number(j?.data?.amount) || 0;
          if (v) ethUsdCache = v;
          alive && setP(v);
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return p;
}

// ------------------------------------------------------------------ lecture contrat
export function useCharities() {
  const q = useReadContract({ ...lp, functionName: "getCharities", query: { enabled: !!LAUNCHPAD, refetchInterval: 30_000 } });
  return { ...q, charities: (q.data as unknown as Charity[] | undefined) ?? [] };
}

export type CoinFull = Coin & { address: `0x${string}`; meta: Meta; name: string; symbol: string };

export function useLatestCoins(count = 200) {
  const q = useReadContract({
    ...lp,
    functionName: "getLatestCoins",
    args: [0n, BigInt(count)],
    query: { enabled: !!LAUNCHPAD, refetchInterval: 8_000 },
  });
  const names = useCoinNames();
  const data = q.data as unknown as [readonly `0x${string}`[], readonly Coin[], readonly Meta[]] | undefined;
  const coins: CoinFull[] = useMemo(
    () =>
      data
        ? data[0].map((address, i) => ({
            address,
            ...data[1][i],
            meta: data[2][i],
            name: names[address.toLowerCase()]?.name || "",
            symbol: names[address.toLowerCase()]?.symbol || "",
          }))
        : [],
    [data, names]
  );
  return { ...q, coins };
}

export function useTotals() {
  const q = useReadContracts({
    contracts: [
      { ...lp, functionName: "totalDonated" },
      { ...lp, functionName: "totalVolume" },
      { ...lp, functionName: "coinsCount" },
      { ...lp, functionName: "totalCreatorRewards" },
    ],
    query: { enabled: !!LAUNCHPAD, refetchInterval: 12_000 },
  });
  const r = (i: number) => (q.data?.[i]?.result as bigint | undefined) ?? 0n;
  return { donated: r(0), volume: r(1), count: r(2), creatorRewards: r(3) };
}

export function useShares() {
  const q = useReadContracts({
    contracts: [
      { ...lp, functionName: "charityShare" },
      { ...lp, functionName: "platformShare" },
    ],
    query: { enabled: !!LAUNCHPAD },
  });
  return {
    charityShare: Number((q.data?.[0]?.result as bigint | undefined) ?? 5000n),
    platformShare: Number((q.data?.[1]?.result as bigint | undefined) ?? 0n),
  };
}

export function useRewards(addr?: `0x${string}`) {
  const { address } = useAccount();
  const who = addr || address;
  const q = useReadContracts({
    contracts: [
      { ...lp, functionName: "creatorRewards", args: who ? [who] : undefined },
      { ...lp, functionName: "creatorRewardsClaimed", args: who ? [who] : undefined },
    ],
    query: { enabled: !!LAUNCHPAD && !!who, refetchInterval: 10_000 },
  });
  return {
    ...q,
    claimable: (q.data?.[0]?.result as bigint | undefined) ?? 0n,
    claimed: (q.data?.[1]?.result as bigint | undefined) ?? 0n,
  };
}

// ------------------------------------------------------------------ logs
const coinCreated = parseAbiItem(
  "event CoinCreated(address indexed token, address indexed creator, uint256 indexed charityId, string name, string symbol, string image, uint256 feeBps)"
);
const tradeEvent = parseAbiItem(
  "event Trade(address indexed token, address indexed trader, bool isBuy, uint256 ethAmount, uint256 tokenAmount, uint256 fee, uint256 virtualEth, uint256 virtualTokens, uint256 timestamp)"
);

export type TradeLog = {
  token: `0x${string}`;
  trader: `0x${string}`;
  isBuy: boolean;
  ethAmount: bigint;
  tokenAmount: bigint;
  fee: bigint;
  virtualEth: bigint;
  virtualTokens: bigint;
  timestamp: bigint;
  hash: `0x${string}`;
  key: string;
};

async function getLogsChunked<T>(fetcher: (from: bigint, to: bigint) => Promise<T[]>, from: bigint, to: bigint) {
  try {
    return await fetcher(from, to);
  } catch {
    const out: T[] = [];
    const step = 200_000n;
    for (let a = from; a <= to; a += step) {
      const b = a + step - 1n > to ? to : a + step - 1n;
      out.push(...(await fetcher(a, b)));
    }
    return out;
  }
}

type Names = Record<string, { name: string; symbol: string }>;
let namesCache: Names = {};

/** Noms / symboles de tous les coins (event CoinCreated). */
export function useCoinNames() {
  const client = usePublicClient();
  const [names, setNames] = useState<Names>(namesCache);
  useEffect(() => {
    if (!client || !LAUNCHPAD) return;
    let alive = true;
    const load = async () => {
      try {
        const latest = await client.getBlockNumber();
        const logs = await getLogsChunked(
          (fromBlock, toBlock) => client.getLogs({ address: LAUNCHPAD as `0x${string}`, event: coinCreated, fromBlock, toBlock }),
          LAUNCHPAD_BLOCK,
          latest
        );
        const m: Names = {};
        for (const l of logs) m[(l.args.token as string).toLowerCase()] = { name: l.args.name as string, symbol: l.args.symbol as string };
        namesCache = m;
        alive && setNames(m);
      } catch (e) {
        console.error(e);
      }
    };
    load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [client]);
  return names;
}

/** Trades d'un coin (token défini) ou de tout le launchpad (token absent, fenêtre récente). */
export function useTrades(token?: `0x${string}`, refreshKey = 0, recentBlocks?: bigint) {
  const client = usePublicClient();
  const [trades, setTrades] = useState<TradeLog[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!client || !LAUNCHPAD) return;
    let alive = true;
    const load = async () => {
      try {
        const latest = await client.getBlockNumber();
        let from = LAUNCHPAD_BLOCK;
        if (recentBlocks && latest - recentBlocks > from) from = latest - recentBlocks;
        const logs = await getLogsChunked(
          (fromBlock, toBlock) =>
            client.getLogs({
              address: LAUNCHPAD as `0x${string}`,
              event: tradeEvent,
              args: token ? { token } : undefined,
              fromBlock,
              toBlock,
            }),
          from,
          latest
        );
        if (!alive) return;
        setTrades(
          logs
            .map((l) => ({
              ...(l.args as Omit<TradeLog, "hash" | "key">),
              hash: l.transactionHash as `0x${string}`,
              key: `${l.transactionHash}-${l.logIndex}`,
            }))
            .sort((a, b) => Number(b.timestamp - a.timestamp))
        );
      } catch (e) {
        console.error(e);
      } finally {
        alive && setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 7_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [client, token, refreshKey, recentBlocks]);
  return { trades, loading };
}

/** Holders d'un coin, recalculés depuis les trades (exact tant que le coin n'a pas migré). */
export function holdersFrom(trades: TradeLog[]) {
  const m = new Map<string, bigint>();
  for (const t of trades) {
    const k = t.trader.toLowerCase();
    m.set(k, (m.get(k) ?? 0n) + (t.isBuy ? t.tokenAmount : -t.tokenAmount));
  }
  return [...m.entries()]
    .filter(([, v]) => v > 0n)
    .map(([address, amount]) => ({ address: address as `0x${string}`, amount }))
    .sort((a, b) => (b.amount > a.amount ? 1 : -1));
}

/** Wallet de dons d'Obsyd (0x0 si chaque association a sa propre adresse). */
export function useDonationWallet() {
  const q = useReadContract({ ...lp, functionName: "donationWallet", query: { enabled: !!LAUNCHPAD } });
  return q.data as `0x${string}` | undefined;
}
