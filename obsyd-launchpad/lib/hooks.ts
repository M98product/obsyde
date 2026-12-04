"use client";
import { useEffect, useState } from "react";
import { usePublicClient, useReadContract } from "wagmi";
import { parseAbiItem } from "viem";
import { launchpadAbi } from "./abi";
import { LAUNCHPAD, LAUNCHPAD_BLOCK } from "./config";
import type { Charity, Coin } from "./utils";

export function useEthUsd() {
  const [p, setP] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("https://api.coinbase.com/v2/prices/ETH-USD/spot")
        .then((r) => r.json())
        .then((j) => alive && setP(Number(j?.data?.amount) || 0))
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

export function useCharities() {
  const q = useReadContract({
    address: LAUNCHPAD || undefined,
    abi: launchpadAbi,
    functionName: "getCharities",
    query: { enabled: !!LAUNCHPAD, refetchInterval: 30_000 },
  });
  return { ...q, charities: (q.data as unknown as Charity[] | undefined) ?? [] };
}

export function useLatestCoins(count = 60) {
  const q = useReadContract({
    address: LAUNCHPAD || undefined,
    abi: launchpadAbi,
    functionName: "getLatestCoins",
    args: [0n, BigInt(count)],
    query: { enabled: !!LAUNCHPAD, refetchInterval: 10_000 },
  });
  const data = q.data as unknown as [readonly `0x${string}`[], readonly Coin[]] | undefined;
  const coins = data ? data[0].map((addr, i) => ({ address: addr, ...data[1][i] })) : [];
  return { ...q, coins };
}

export type CoinWithAddr = Coin & { address: `0x${string}` };

const coinCreated = parseAbiItem(
  "event CoinCreated(address indexed token, address indexed creator, uint256 indexed charityId, string name, string symbol, string image, string description)"
);
const tradeEvent = parseAbiItem(
  "event Trade(address indexed token, address indexed trader, bool isBuy, uint256 ethAmount, uint256 tokenAmount, uint256 fee, uint256 virtualEth, uint256 virtualTokens, uint256 timestamp)"
);

export type TradeLog = {
  trader: `0x${string}`;
  isBuy: boolean;
  ethAmount: bigint;
  tokenAmount: bigint;
  fee: bigint;
  virtualEth: bigint;
  virtualTokens: bigint;
  timestamp: bigint;
  hash: `0x${string}`;
};

/** Lit les logs en morceaux si le RPC refuse une plage trop grande. */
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

export function useTrades(token?: `0x${string}`, refreshKey = 0) {
  const client = usePublicClient();
  const [trades, setTrades] = useState<TradeLog[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!client || !token || !LAUNCHPAD) return;
    let alive = true;
    const load = async () => {
      try {
        const latest = await client.getBlockNumber();
        const logs = await getLogsChunked(
          (fromBlock, toBlock) =>
            client.getLogs({ address: LAUNCHPAD as `0x${string}`, event: tradeEvent, args: { token }, fromBlock, toBlock }),
          LAUNCHPAD_BLOCK,
          latest
        );
        if (!alive) return;
        setTrades(
          logs.map((l) => ({
            ...(l.args as Omit<TradeLog, "hash">),
            hash: l.transactionHash as `0x${string}`,
          }))
        );
      } catch (e) {
        console.error(e);
      } finally {
        alive && setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 8_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [client, token, refreshKey]);
  return { trades, loading };
}

export type CoinMeta = { name: string; symbol: string; image: string; description: string };

/** Noms / symboles de tous les coins (via l'event CoinCreated, une seule requête). */
export function useCoinMetas() {
  const client = usePublicClient();
  const [metas, setMetas] = useState<Record<string, CoinMeta>>({});
  useEffect(() => {
    if (!client || !LAUNCHPAD) return;
    let alive = true;
    const load = async () => {
      try {
        const latest = await client.getBlockNumber();
        const logs = await getLogsChunked(
          (fromBlock, toBlock) =>
            client.getLogs({ address: LAUNCHPAD as `0x${string}`, event: coinCreated, fromBlock, toBlock }),
          LAUNCHPAD_BLOCK,
          latest
        );
        if (!alive) return;
        const m: Record<string, CoinMeta> = {};
        for (const l of logs) {
          const a = l.args;
          m[(a.token as string).toLowerCase()] = {
            name: a.name as string,
            symbol: a.symbol as string,
            image: a.image as string,
            description: a.description as string,
          };
        }
        setMetas(m);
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
  return metas;
}
