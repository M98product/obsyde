"use client";
import { useEffect, useRef } from "react";
import { createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import type { TradeLog } from "@/lib/hooks";

const TF = 60; // bougies d'une minute

export default function PriceChart({ trades, ethUsd, startPrice }: { trades: TradeLog[]; ethUsd: number; startPrice: number }) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const c = createChart(el.current, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: "#8b8b85", fontFamily: "JetBrains Mono, monospace", fontSize: 11 },
      grid: { vertLines: { color: "#141414" }, horzLines: { color: "#141414" } },
      rightPriceScale: { borderColor: "#1d1d1d" },
      timeScale: { borderColor: "#1d1d1d", timeVisible: true, secondsVisible: false },
      crosshair: { mode: 0 },
    });
    const s = c.addCandlestickSeries({
      upColor: "#d4ff3a",
      downColor: "#ff5a4e",
      borderVisible: false,
      wickUpColor: "#d4ff3a",
      wickDownColor: "#ff5a4e",
      priceFormat: { type: "custom", minMove: 1e-12, formatter: (p: number) => fmtPrice(p) },
    });
    chart.current = c;
    series.current = s;
    return () => c.remove();
  }, []);

  useEffect(() => {
    if (!series.current) return;
    const mult = ethUsd || 1;
    // prix de fin de bougie = prix après le trade ; on ouvre au prix de clôture précédent
    let prev = startPrice * mult;
    const candles = new Map<number, { open: number; high: number; low: number; close: number }>();
    const sorted = [...trades].sort((a, b) => Number(a.timestamp - b.timestamp));
    for (const t of sorted) {
      const price = (Number(t.virtualEth) / Number(t.virtualTokens)) * mult;
      const bucket = Math.floor(Number(t.timestamp) / TF) * TF;
      const c = candles.get(bucket);
      if (!c) candles.set(bucket, { open: prev, high: Math.max(prev, price), low: Math.min(prev, price), close: price });
      else {
        c.high = Math.max(c.high, price);
        c.low = Math.min(c.low, price);
        c.close = price;
      }
      prev = price;
    }
    series.current.setData(
      [...candles.entries()].map(([time, c]) => ({ time: time as UTCTimestamp, ...c }))
    );
    chart.current?.timeScale().fitContent();
  }, [trades, ethUsd, startPrice]);

  return <div ref={el} className="chart" />;
}

function fmtPrice(p: number) {
  if (p === 0) return "0";
  if (p >= 1) return p.toFixed(4);
  const s = p.toPrecision(4);
  return s.includes("e") ? p.toFixed(12).replace(/0+$/, "") : s;
}
