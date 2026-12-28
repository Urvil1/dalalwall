"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Info } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MiniSparkline } from "@/components/MiniSparkline";
import { getSnapshot } from "@/lib/data";

export default function AdrTrackerPage() {
  const snapshot = getSnapshot();
  const adrs = snapshot.adr_spreads ?? [];
  const [selectedTicker, setSelectedTicker] = useState<string>(adrs[0]?.adr_ticker ?? "");
  const activeAdr = adrs.find((a) => a.adr_ticker === selectedTicker) ?? adrs[0];

  const chartData = activeAdr
    ? activeAdr.spread_history.map(([date, prem]) => ({ date, premium: prem }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
            <ArrowLeftRight className="h-3 w-3" /> Dual-Listed NYSE ↔ NSE Spread
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
            India ADR Premium / Discount Tracker
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Compare exact FX- and ratio-adjusted NYSE ADR prices against their underlying NSE shares (USD/INR ₹{snapshot.meta.latest_usdinr.toFixed(2)}).
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {adrs.map((a) => {
          const isPremium = a.premium_pct >= 0;
          const isSelected = activeAdr?.adr_ticker === a.adr_ticker;
          const sparkVals = a.spread_history.slice(-20).map(([, v]) => v);
          return (
            <button
              key={a.adr_ticker}
              onClick={() => setSelectedTicker(a.adr_ticker)}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                isSelected
                  ? "border-sky-500/60 bg-elevated shadow-lg"
                  : "border-borderSubtle bg-surface hover:border-zinc-600"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-sm font-bold text-sky-300">{a.adr_ticker}</span>
                  <span className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                    1:{a.nse_shares_per_adr}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-xs text-zinc-400">{a.name}</div>
              </div>

              <div className="my-3 flex items-center justify-between gap-2">
                <div
                  className={`font-mono text-xl font-bold tabular-nums ${
                    isPremium ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {isPremium ? "+" : ""}
                  {a.premium_pct.toFixed(2)}%
                </div>
                <MiniSparkline values={sparkVals} positive={isPremium} width={58} height={22} />
              </div>

              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>20D avg: {a.avg_premium_20d_pct >= 0 ? "+" : ""}{a.avg_premium_20d_pct.toFixed(2)}%</span>
                <span className={isPremium ? "text-emerald-400/80" : "text-rose-400/80"}>
                  {isPremium ? "Premium" : "Discount"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected ADR Spread Chart */}
      {activeAdr && (
        <div className="rounded-xl border border-borderSubtle bg-surface p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                {activeAdr.adr_ticker} vs. {activeAdr.nse_ticker} — 60D Premium / Discount History
              </h2>
              <p className="text-xs text-zinc-400">
                Implied NSE price: <strong className="font-mono text-zinc-200">₹{activeAdr.implied_inr_per_share.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>{" "}
                vs. actual NSE close: <strong className="font-mono text-zinc-200">₹{activeAdr.nse_price_inr.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>{" "}
                (1 ADR = {activeAdr.nse_shares_per_adr} NSE share{activeAdr.nse_shares_per_adr > 1 ? "s" : ""})
              </p>
            </div>
            <Link
              href={`/stock/${encodeURIComponent(activeAdr.nse_ticker)}`}
              className="text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              Open {activeAdr.nse_ticker} detail →
            </Link>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="#27272e" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#71717a", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "#27272e" }}
                  tickFormatter={(v: string) => v.slice(5)}
                  minTickGap={28}
                />
                <YAxis
                  tick={{ fill: "#71717a", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                  width={48}
                />
                <ReferenceLine y={0} stroke="#52525b" strokeDasharray="4 4" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181d",
                    border: "1px solid #27272e",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(v: unknown) => {
                    const num = Number(v);
                    return [`${num >= 0 ? "+" : ""}${num.toFixed(2)}%`, "ADR Spread"];
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="premium"
                  stroke="#f59e0b"
                  strokeWidth={2.2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Breakdown Table */}
      <div className="overflow-hidden rounded-xl border border-borderSubtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-borderSubtle bg-canvas/50 text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">ADR ↔ NSE</th>
                <th className="px-4 py-3 text-right">Ratio</th>
                <th className="px-4 py-3 text-right">ADR (USD)</th>
                <th className="px-4 py-3 text-right">Implied INR</th>
                <th className="px-4 py-3 text-right">NSE (INR)</th>
                <th className="px-4 py-3 text-right">Spread</th>
                <th className="px-4 py-3 text-right">20D Avg</th>
                <th className="px-4 py-3 text-right">60D Range</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSubtle/60">
              {adrs.map((a) => {
                const isPrem = a.premium_pct >= 0;
                return (
                  <tr key={a.adr_ticker} className="hover:bg-elevated/60">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold">
                        <span className="text-sky-300">{a.adr_ticker}</span>
                        <span className="mx-1.5 text-zinc-600">↔</span>
                        <Link href={`/stock/${encodeURIComponent(a.nse_ticker)}`} className="text-amber-300 hover:underline">
                          {a.nse_ticker}
                        </Link>
                      </div>
                      <div className="text-[11px] text-zinc-500">{a.name}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-300">1:{a.nse_shares_per_adr}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-100">${a.adr_price_usd.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-200">
                      ₹{a.implied_inr_per_share.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-200">
                      ₹{a.nse_price_inr.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        isPrem ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {isPrem ? "+" : ""}{a.premium_pct.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-400">
                      {a.avg_premium_20d_pct >= 0 ? "+" : ""}{a.avg_premium_20d_pct.toFixed(2)}%
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-zinc-400">
                      {a.min_premium_60d_pct.toFixed(1)}% .. {a.max_premium_60d_pct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formula Note */}
      <div className="flex items-start gap-2.5 rounded-xl border border-borderSubtle bg-surface/60 p-4 text-xs text-zinc-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
        <div>
          <strong className="text-zinc-200">Formula:</strong>{" "}
          <code className="font-mono text-sky-300">
            Implied INR = (ADR_USD × USDINR) ÷ nse_shares_per_adr
          </code>
          . Note that EOD closes occur in different time zones (US closes ~11 hours after NSE), so spreads reflect both structural fungibility premiums (e.g., HDFC Bank) and overnight news flow.
        </div>
      </div>
    </div>
  );
}
