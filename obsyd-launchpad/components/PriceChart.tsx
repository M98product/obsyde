"use client";
import { useEffect, useRef } from "react";
import { createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import type { TradeLog } from "@/lib/hooks";
import { fmtPrice as fmtP } from "@/lib/utils";

const TF = 60; // 1-minute candles

export default function PriceChart({ trades, ethUsd, startPrice }: { trades: TradeLog[]; ethUsd: number; startPrice: number }) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const c = createChart(el.current, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: "#4a6585", fontFamily: "Inter, sans-serif", fontSize: 11 },
      grid: { vertLines: { color: "#eef3f8" }, horzLines: { color: "#eef3f8" } },
      rightPriceScale: { borderColor: "#dbe7f2" },
      timeScale: { borderColor: "#dbe7f2", timeVisible: true, secondsVisible: false },
      crosshair: { mode: 0 },
    });
    const s = c.addCandlestickSeries({
      upColor: "#12a37a",
      downColor: "#e5484d",
      borderVisible: false,
      wickUpColor: "#12a37a",
      wickDownColor: "#e5484d",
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
  return fmtP(p);
}
