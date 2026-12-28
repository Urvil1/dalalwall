"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, X } from "lucide-react";
import { useCurrencyLens } from "@/components/CurrencyLensContext";
import { NormalizedChart } from "@/components/NormalizedChart";
import {
  convertPrice,
  formatMarketCap,
  formatMoney,
  formatPct,
  getFxAdjustedReturn,
  getSnapshot,
} from "@/lib/data";

function CompareInner() {
  const searchParams = useSearchParams();
  const { currency } = useCurrencyLens();
  const snapshot = getSnapshot();

  const initialTickers = useMemo(() => {
    const raw = searchParams.get("tickers");
    if (!raw) return ["TCS.NS", "ACN", "MSFT"];
    const list = raw
      .split(",")
      .map((t) => decodeURIComponent(t).trim())
      .filter((t) => snapshot.symbols.some((s) => s.ticker === t));
    return list.length > 0 ? list.slice(0, 4) : ["TCS.NS", "ACN"];
  }, [searchParams, snapshot.symbols]);

  const [selected, setSelected] = useState<string[]>(initialTickers);
  const [range, setRange] = useState<20 | 60 | 120>(120);
  const [pickTicker, setPickTicker] = useState("");

  const selectedSymbols = useMemo(
    () =>
      selected
        .map((t) => snapshot.symbols.find((s) => s.ticker === t))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [selected, snapshot.symbols]
  );

  const available = useMemo(
    () => snapshot.symbols.filter((s) => !selected.includes(s.ticker)),
    [snapshot.symbols, selected]
  );

  const addTicker = (t: string) => {
    if (!t || selected.includes(t) || selected.length >= 4) return;
    setSelected((prev) => [...prev, t]);
    setPickTicker("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Cross-Border Comparator</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Overlay up to 4 NSE or US symbols normalized to Base 100 in{" "}
            <strong className="text-zinc-200">{currency}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-borderSubtle bg-surface p-0.5 self-start">
          {([20, 60, 120] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded px-3 py-1 text-xs font-medium transition ${
                range === r ? "bg-elevated text-sky-300" : "text-zinc-500 hover:text-zinc-200"
              }`}
            >
              {r === 20 ? "1M" : r === 60 ? "3M" : "6M"}
            </button>
          ))}
        </div>
      </div>

      {/* Picker */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-borderSubtle bg-surface p-3">
        {selectedSymbols.map((s) => (
          <span
            key={s.ticker}
            className="inline-flex items-center gap-1.5 rounded-full border border-borderSubtle bg-elevated px-3 py-1 text-xs font-medium"
          >
            <span className={s.country === "IN" ? "text-amber-300" : "text-sky-300"}>
              {s.ticker}
            </span>
            <button
              onClick={() => setSelected((prev) => prev.filter((t) => t !== s.ticker))}
              className="text-zinc-500 hover:text-zinc-200"
              aria-label={`Remove ${s.ticker}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}

        {selected.length < 4 && (
          <div className="flex items-center gap-1.5">
            <select
              value={pickTicker}
              onChange={(e) => addTicker(e.target.value)}
              className="rounded-md border border-borderSubtle bg-canvas px-2.5 py-1 text-xs text-zinc-200 outline-none focus:border-sky-500"
            >
              <option value="">+ Add symbol ({4 - selected.length} left)...</option>
              {available.map((s) => (
                <option key={s.ticker} value={s.ticker}>
                  {s.ticker} — {s.name} ({s.country})
                </option>
              ))}
            </select>
            <Plus className="h-3.5 w-3.5 text-zinc-500" />
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="rounded-xl border border-borderSubtle bg-surface p-5">
        <NormalizedChart
          symbols={selectedSymbols}
          currency={currency}
          mode="normalized"
          rangeDays={range}
          height={360}
        />
      </div>

      {/* Matrix */}
      <div className="overflow-hidden rounded-xl border border-borderSubtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-borderSubtle bg-canvas/50 text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Metric</th>
                {selectedSymbols.map((s) => (
                  <th key={s.ticker} className="px-4 py-3 text-right font-mono text-zinc-200">
                    {s.ticker}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSubtle/60">
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">Market / Sector</td>
                {selectedSymbols.map((s) => (
                  <td key={s.ticker} className="px-4 py-2.5 text-right text-zinc-300">
                    {s.country} · {s.sector}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">Price ({currency})</td>
                {selectedSymbols.map((s) => (
                  <td key={s.ticker} className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-100">
                    {formatMoney(convertPrice(s.last_price_local, s.currency, currency), currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">Market Cap ({currency})</td>
                {selectedSymbols.map((s) => (
                  <td key={s.ticker} className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                    {formatMarketCap(s.market_cap_usd_b, currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">P/E Ratio</td>
                {selectedSymbols.map((s) => (
                  <td key={s.ticker} className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                    {s.pe_ratio?.toFixed(2) ?? "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">ROE</td>
                {selectedSymbols.map((s) => (
                  <td key={s.ticker} className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                    {s.roe !== null ? `${(s.roe * 100).toFixed(1)}%` : "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">Rev Growth YoY</td>
                {selectedSymbols.map((s) => (
                  <td key={s.ticker} className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                    {formatPct(s.rev_growth_yoy, true, 1)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">20D Return ({currency})</td>
                {selectedSymbols.map((s) => {
                  const r = getFxAdjustedReturn(s, currency, 20);
                  return (
                    <td
                      key={s.ticker}
                      className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        r >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(r)}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">60D Return ({currency})</td>
                {selectedSymbols.map((s) => {
                  const r = getFxAdjustedReturn(s, currency, 60);
                  return (
                    <td
                      key={s.ticker}
                      className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        r >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(r)}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-400">120D Return ({currency})</td>
                {selectedSymbols.map((s) => {
                  const r = getFxAdjustedReturn(s, currency, 120);
                  return (
                    <td
                      key={s.ticker}
                      className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        r >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(r)}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-zinc-500">Loading comparator...</div>}>
      <CompareInner />
    </Suspense>
  );
}
