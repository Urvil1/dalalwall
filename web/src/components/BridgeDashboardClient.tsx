"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Globe2, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCurrencyLens } from "./CurrencyLensContext";
import { formatPct, getFxAdjustedReturn, getSnapshot } from "@/lib/data";

export function BridgeDashboardClient() {
  const { currency } = useCurrencyLens();
  const snapshot = getSnapshot();

  const sectorMirrorData = useMemo(() => {
    const stocks = snapshot.symbols.filter((s) => !s.is_benchmark);
    const groups = new Map<string, { us: number[]; in: number[] }>();
    for (const s of stocks) {
      if (s.country !== "US" && s.country !== "IN") continue;
      const g = groups.get(s.sector) ?? { us: [], in: [] };
      const ret20 = getFxAdjustedReturn(s, currency, 20) * 100;
      if (s.country === "US") g.us.push(ret20);
      else g.in.push(ret20);
      groups.set(s.sector, g);
    }
    return Array.from(groups.entries())
      .filter(([, g]) => g.us.length > 0 && g.in.length > 0)
      .map(([sector, g]) => ({
        sector: sector
          .replace("Information Technology", "IT")
          .replace("Consumer Discretionary", "Auto / Disc.")
          .replace("Consumer Staples", "Staples")
          .replace("Communication Services", "Telecom"),
        US: Number((g.us.reduce((a, b) => a + b, 0) / g.us.length).toFixed(2)),
        India: Number((g.in.reduce((a, b) => a + b, 0) / g.in.length).toFixed(2)),
      }));
  }, [currency, snapshot.symbols]);

  const topRipples = snapshot.brief.top_ripples.slice(0, 6);
  const divergences = snapshot.brief.notable_divergences.slice(0, 8);
  const macroItems = ["^GSPC", "^IXIC", "^TNX", "BZ=F", "GC=F", "^VIX"]
    .map((t) => snapshot.symbols.find((s) => s.ticker === t))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-borderSubtle bg-gradient-to-br from-surface via-canvas to-elevated p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              While India Slept · US → NSE Overnight Ripple Brief
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
              Wall Street &amp; Dalal Street,{" "}
              <span className="bg-gradient-to-r from-amber-300 via-zinc-100 to-sky-300 bg-clip-text text-transparent">
                in one currency lens.
              </span>
            </h1>
            <p className="text-sm text-zinc-400 sm:text-base">
              Screen <strong>{snapshot.meta.symbol_count}</strong> flagship NSE, US, and macro tickers side by side,
              normalized live to <strong className="text-zinc-200">{currency}</strong>. Track{" "}
              <strong>{snapshot.meta.link_count}</strong> curated twin relationships with holiday-aligned{" "}
              <code className="rounded bg-elevated px-1.5 py-0.5 font-mono text-xs text-sky-300">lag-1 β</code>.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/screener"
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-white"
            >
              Open Unified Screener <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/compare?tickers=TCS.NS,ACN,MSFT"
              className="inline-flex items-center gap-2 rounded-lg border border-borderSubtle bg-elevated px-4 py-2 text-sm font-medium text-zinc-200 transition hover:border-zinc-500"
            >
              <Globe2 className="h-4 w-4 text-sky-400" /> Compare Twins
            </Link>
            <Link
              href="/adr"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-200 transition hover:border-amber-400/60"
            >
              ADR Spreads →
            </Link>
          </div>
        </div>

        {/* Overnight Macro Strip */}
        <div className="relative mt-6 grid grid-cols-2 gap-2.5 border-t border-borderSubtle pt-5 sm:grid-cols-3 lg:grid-cols-6">
          {macroItems.map((m) => {
            const pos = m.ret_1d_local >= 0;
            return (
              <Link
                key={m.ticker}
                href={`/stock/${encodeURIComponent(m.ticker)}`}
                className="rounded-lg border border-borderSubtle/80 bg-canvas/70 px-3 py-2.5 transition hover:border-zinc-600"
              >
                <div className="text-[11px] text-zinc-500">{m.name.replace(" Futures", "").replace(" Volatility Index", " VIX")}</div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                    {m.last_price_local.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                  </span>
                  <span className={`font-mono text-xs font-medium tabular-nums ${pos ? "text-emerald-400" : "text-rose-400"}`}>
                    {formatPct(m.ret_1d_local)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Top Overnight Ripple Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Top Overnight US → India Ripples</h2>
            <p className="text-xs text-zinc-400">
              Ranked by <code className="font-mono text-zinc-300">|US 1D move × 90D lag-1 β|</code> from the latest strictly prior US close.
            </p>
          </div>
          <Link href="/pairs" className="text-xs font-medium text-sky-400 hover:text-sky-300">
            Explore all {snapshot.meta.link_count} twin links →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {topRipples.map((r) => {
            const usPos = r.us_1d_pct >= 0;
            const inPos = r.implied_in_move_pct >= 0;
            return (
              <div
                key={`${r.us_ticker}-${r.in_ticker}`}
                className="flex flex-col justify-between rounded-xl border border-borderSubtle bg-surface p-4 transition hover:border-zinc-600"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="rounded bg-elevated px-2 py-0.5 text-zinc-400">{r.sector}</span>
                    <span className="capitalize text-zinc-500">{r.relationship.replace("_", " ")}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/stock/${encodeURIComponent(r.us_ticker)}`}
                        className="font-mono text-sm font-bold text-sky-300 hover:underline"
                      >
                        {r.us_ticker}
                      </Link>
                      <div className={`font-mono text-xs font-semibold tabular-nums ${usPos ? "text-emerald-400" : "text-rose-400"}`}>
                        {formatPct(r.us_1d_pct, false)}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-zinc-600" />
                    <div className="text-right">
                      <Link
                        href={`/stock/${encodeURIComponent(r.in_ticker)}`}
                        className="font-mono text-sm font-bold text-amber-300 hover:underline"
                      >
                        {r.in_ticker}
                      </Link>
                      <div className="text-[11px] text-zinc-400">{r.in_name}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-canvas/80 p-2.5 text-center">
                    <div>
                      <div className="text-[10px] text-zinc-500">Implied IN</div>
                      <div
                        className={`mt-0.5 flex items-center justify-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
                          inPos ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {inPos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                        {formatPct(r.implied_in_move_pct, false)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Lag-1 β</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-200">
                        {r.lag1_beta_90d?.toFixed(2) ?? "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Lag-1 r</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-200">
                        {r.lag1_corr_90d?.toFixed(2) ?? "—"}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-borderSubtle/70 pt-3 text-xs">
                  <span className="text-zinc-500">
                    Div Z:{" "}
                    <span
                      className={`font-mono font-medium ${
                        r.divergence_z_20d !== null && Math.abs(r.divergence_z_20d) >= 1.8
                          ? "text-violet-400"
                          : "text-zinc-300"
                      }`}
                    >
                      {r.divergence_z_20d !== null ? `${r.divergence_z_20d.toFixed(2)}σ` : "—"}
                    </span>
                  </span>
                  <Link
                    href={`/compare?tickers=${encodeURIComponent(r.us_ticker)},${encodeURIComponent(r.in_ticker)}`}
                    className="font-medium text-sky-400 hover:text-sky-300"
                  >
                    Compare pair →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Notable Divergences + Sector Mirror Chart */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-borderSubtle bg-surface p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">Notable Cross-Border Divergences</h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                <span>20D spread ≥ 1.8σ from trailing history</span>
                <span className="rounded border border-borderSubtle bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  fixed USD basis
                </span>
              </p>
            </div>
            <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-300">
              {divergences.length} alerts
            </span>
          </div>

          {divergences.length === 0 ? (
            <div className="rounded-lg bg-canvas p-6 text-center text-xs text-zinc-500">
              All mapped twin pairs are currently trading within ±1.8σ of their historical spread.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-borderSubtle text-[11px] uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="pb-2">Twin Pair</th>
                    <th className="pb-2 text-right">20D Spread</th>
                    <th className="pb-2 text-right">Z-Score</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderSubtle/60">
                  {divergences.map((d) => {
                    const spreadPos = (d.ret_spread_20d_usd ?? 0) >= 0;
                    return (
                      <tr key={`${d.source}-${d.target}-${d.relationship}`} className="hover:bg-elevated/50">
                        <td className="py-2.5 pr-2 font-mono">
                          <span className="text-sky-300">{d.source}</span>
                          <span className="mx-1.5 text-zinc-600">→</span>
                          <span className="text-amber-300">{d.target}</span>
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono tabular-nums ${
                            spreadPos ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {formatPct(d.ret_spread_20d_usd)}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-violet-300">
                          {d.divergence_z_20d !== null ? `${d.divergence_z_20d > 0 ? "+" : ""}${d.divergence_z_20d.toFixed(2)}σ` : "—"}
                        </td>
                        <td className="py-2.5 text-right">
                          <Link
                            href={`/compare?tickers=${encodeURIComponent(d.source)},${encodeURIComponent(d.target)}`}
                            className="text-sky-400 hover:underline"
                          >
                            Chart
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-borderSubtle bg-surface p-5 lg:col-span-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-zinc-100">
              20D Sector Mirror ({currency}-Adjusted)
            </h2>
            <p className="text-xs text-zinc-400">
              Average 20-day return per sector across US vs. Indian equities in {currency}
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectorMirrorData} margin={{ top: 8, right: 8, bottom: 26, left: -12 }}>
                <CartesianGrid stroke="#27272e" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="sector"
                  interval={0}
                  angle={-24}
                  textAnchor="end"
                  height={48}
                  tick={{ fill: "#a1a1aa", fontSize: 10 }}
                  tickLine={false}
                  axisLine={{ stroke: "#27272e" }}
                />
                <YAxis tick={{ fill: "#71717a", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181d",
                    border: "1px solid #27272e",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(v: unknown) => [`${Number(v).toFixed(2)}%`, undefined]}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="US" fill="#38bdf8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="India" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
