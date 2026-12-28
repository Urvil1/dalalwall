"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Star } from "lucide-react";
import { useCurrencyLens } from "./CurrencyLensContext";
import { useWatchlist } from "./WatchlistContext";
import { NormalizedChart } from "./NormalizedChart";
import {
  convertPrice,
  formatMarketCap,
  formatMoney,
  formatPct,
  getFxAdjustedReturn,
} from "@/lib/data";
import type { PairMetric, SymbolLink, SymbolRecord } from "@/lib/types";

interface LinkedTwin {
  link: SymbolLink;
  metric?: PairMetric;
  peer?: SymbolRecord;
  direction: "outbound" | "inbound";
}

interface StockDetailClientProps {
  symbol: SymbolRecord;
  twins: LinkedTwin[];
}

export function StockDetailClient({ symbol, twins }: StockDetailClientProps) {
  const { currency } = useCurrencyLens();
  const watchlist = useWatchlist();
  const [range, setRange] = useState<20 | 60 | 120>(120);
  const [chartMode, setChartMode] = useState<"overlay" | "price">("overlay");
  const isWatched = watchlist.has(symbol.ticker);

  const validPeers = useMemo(
    () => twins.map((t) => t.peer).filter((p): p is SymbolRecord => Boolean(p && !p.is_benchmark)).slice(0, 2),
    [twins]
  );

  const chartSymbols = chartMode === "overlay" && validPeers.length > 0 ? [symbol, ...validPeers] : [symbol];

  const convertedPrice = convertPrice(symbol.last_price_local, symbol.currency, currency);
  const otherCcy = currency === "INR" ? "USD" : "INR";
  const otherPrice = convertPrice(symbol.last_price_local, symbol.currency, otherCcy);

  const ret20 = getFxAdjustedReturn(symbol, currency, 20);
  const ret60 = getFxAdjustedReturn(symbol, currency, 60);
  const ret120 = getFxAdjustedReturn(symbol, currency, 120);

  const peerPeValues = validPeers.map((p) => p.pe_ratio).filter((v): v is number => v !== null);
  const peerPeMedian =
    peerPeValues.length > 0
      ? [...peerPeValues].sort((a, b) => a - b)[Math.floor(peerPeValues.length / 2)]
      : null;
  const peGapPct =
    symbol.pe_ratio !== null && peerPeMedian !== null && peerPeMedian > 0
      ? ((symbol.pe_ratio / peerPeMedian) - 1) * 100
      : null;

  return (
    <div className="space-y-6">
      <Link href="/screener" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Screener
      </Link>

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-borderSubtle bg-surface p-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-2xl font-bold text-zinc-50 sm:text-3xl">{symbol.ticker}</h1>
            <span
              className={`rounded px-2 py-0.5 text-xs font-semibold ${
                symbol.country === "IN"
                  ? "bg-amber-500/15 text-amber-300"
                  : symbol.country === "US"
                  ? "bg-sky-500/15 text-sky-300"
                  : "bg-zinc-700/40 text-zinc-300"
              }`}
            >
              {symbol.exchange}
            </span>
            <span className="rounded bg-elevated px-2 py-0.5 text-xs text-zinc-400">{symbol.sector}</span>
            <button
              onClick={() => watchlist.toggle(symbol.ticker)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                isWatched
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                  : "border-borderSubtle bg-canvas text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
              }`}
            >
              <Star className={`h-3 w-3 ${isWatched ? "fill-amber-400" : ""}`} />
              {isWatched ? "Watching" : "Watch"}
            </button>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            {symbol.name} {symbol.industry ? `· ${symbol.industry}` : ""}
          </p>
        </div>

        <div className="text-left sm:text-right">
          <div className="font-mono text-2xl font-bold tabular-nums text-zinc-50 sm:text-3xl">
            {formatMoney(convertedPrice, currency)}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs sm:justify-end">
            <span className="font-mono tabular-nums text-zinc-500">
              {formatMoney(otherPrice, otherCcy)} ({otherCcy})
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                symbol.ret_1d_local >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {formatPct(symbol.ret_1d_local)} 1D
            </span>
          </div>
        </div>
      </div>

      {/* Chart Card */}
      <div className="rounded-xl border border-borderSubtle bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(
              [
                ["overlay", validPeers.length > 0 ? "Twin Overlay (Base 100)" : "Base 100"],
                ["price", `Price (${currency})`],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setChartMode(m)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  chartMode === m ? "bg-elevated text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-md border border-borderSubtle bg-canvas p-0.5">
            {([20, 60, 120] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                  range === r ? "bg-elevated text-sky-300" : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {r === 20 ? "1M" : r === 60 ? "3M" : "6M"}
              </button>
            ))}
          </div>
        </div>

        <NormalizedChart
          symbols={chartSymbols}
          currency={currency}
          mode={chartMode === "overlay" ? "normalized" : "price"}
          rangeDays={range}
          height={340}
        />
      </div>

      {/* Stats + Twins */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-borderSubtle bg-surface p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-zinc-100">
            Key Metrics ({currency}-Normalized)
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              ["Market Cap", formatMarketCap(symbol.market_cap_usd_b, currency)],
              ["P/E Ratio", symbol.pe_ratio?.toFixed(2) ?? "—"],
              ["P/B Ratio", symbol.pb_ratio?.toFixed(2) ?? "—"],
              ["ROE", symbol.roe !== null ? `${(symbol.roe * 100).toFixed(1)}%` : "—"],
              ["Rev Growth YoY", formatPct(symbol.rev_growth_yoy, true, 1)],
              ["Profit Margin", symbol.profit_margin !== null ? `${(symbol.profit_margin * 100).toFixed(1)}%` : "—"],
              [`20D Return (${currency})`, formatPct(ret20)],
              [`60D Return (${currency})`, formatPct(ret60)],
              [`120D Return (${currency})`, formatPct(ret120)],
              ["Local Currency", symbol.currency],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-canvas/80 p-3">
                <div className="text-[11px] text-zinc-500">{label}</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">{value}</div>
              </div>
            ))}
          </div>

          {peGapPct !== null && peerPeMedian !== null && (
            <div className="rounded-lg border border-sky-500/20 bg-sky-500/10 p-3 text-xs text-sky-200">
              Valuation vs. mapped peer median P/E ({peerPeMedian.toFixed(1)}x):{" "}
              <strong className="font-mono">
                {peGapPct >= 0 ? `+${peGapPct.toFixed(1)}% premium` : `${peGapPct.toFixed(1)}% discount`}
              </strong>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-borderSubtle bg-surface p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">Mapped Cross-Border Twins &amp; Drivers</h2>
            <span className="text-xs text-zinc-500">{twins.length} links</span>
          </div>

          {twins.length === 0 ? (
            <div className="rounded-lg bg-canvas p-6 text-center text-xs text-zinc-500">
              No curated cross-border links mapped for this symbol yet.
            </div>
          ) : (
            <div className="space-y-3">
              {twins.map(({ link, metric, peer, direction }) => {
                if (!peer) return null;
                return (
                  <div
                    key={`${link.source}-${link.target}-${link.relationship}`}
                    className="rounded-lg border border-borderSubtle/80 bg-canvas/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/stock/${encodeURIComponent(peer.ticker)}`}
                          className={`font-mono text-sm font-bold hover:underline ${
                            peer.country === "IN" ? "text-amber-300" : "text-sky-300"
                          }`}
                        >
                          {peer.ticker}
                        </Link>
                        <span className="text-xs text-zinc-400">{peer.name}</span>
                        <span className="rounded bg-elevated px-1.5 py-0.5 text-[10px] capitalize text-zinc-400">
                          {link.relationship.replace("_", " ")} · {direction === "outbound" ? "drives →" : "← driven by"}
                        </span>
                      </div>
                      <Link
                        href={`/compare?tickers=${encodeURIComponent(symbol.ticker)},${encodeURIComponent(peer.ticker)}`}
                        className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
                      >
                        Compare <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                    <p className="mt-2 text-xs text-zinc-400">{link.rationale}</p>
                    <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-zinc-400">
                      <span>
                        90D Corr: <strong className="font-mono text-zinc-100">{metric?.corr_90d?.toFixed(2) ?? "—"}</strong>
                      </span>
                      <span>
                        Lag-1 β: <strong className="font-mono text-zinc-100">{metric?.lag1_beta_90d?.toFixed(2) ?? "—"}</strong>
                      </span>
                      <span>
                        20D Spread:{" "}
                        <strong
                          className={`font-mono ${
                            (metric?.ret_spread_20d_usd ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {formatPct(metric?.ret_spread_20d_usd)}
                        </strong>
                      </span>
                      <span>
                        Div Z:{" "}
                        <strong
                          className={`font-mono ${
                            metric?.divergence_z_20d !== null && metric?.divergence_z_20d !== undefined && Math.abs(metric.divergence_z_20d) >= 1.8
                              ? "text-violet-300"
                              : "text-zinc-200"
                          }`}
                        >
                          {metric?.divergence_z_20d !== null && metric?.divergence_z_20d !== undefined
                            ? `${metric.divergence_z_20d.toFixed(2)}σ`
                            : "—"}
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
