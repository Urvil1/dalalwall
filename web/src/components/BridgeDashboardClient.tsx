"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  Globe2,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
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

function strengthLabel(corr: number | null): { text: string; tone: string } {
  const abs = Math.abs(corr ?? 0);
  if (abs >= 0.45) return { text: "Strong link", tone: "text-emerald-300 bg-emerald-500/10 border-emerald-500/25" };
  if (abs >= 0.25) return { text: "Moderate link", tone: "text-sky-300 bg-sky-500/10 border-sky-500/25" };
  return { text: "Loose link", tone: "text-zinc-300 bg-elevated border-borderSubtle" };
}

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
      {/* Friendly Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-borderSubtle bg-gradient-to-br from-surface via-canvas to-elevated p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              India ↔ US Stock Bridge · Updated Twice Daily
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
              See how Wall Street moves{" "}
              <span className="bg-gradient-to-r from-amber-300 via-zinc-100 to-sky-300 bg-clip-text text-transparent">
                Dalal Street.
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
              Compare Indian and US stocks fairly in <strong className="text-zinc-200">{currency}</strong> — and spot which
              Indian stocks tend to react after last night&apos;s US market close.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/screener"
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-white"
            >
              Browse All Stocks <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/compare?tickers=TCS.NS,ACN,MSFT"
              className="inline-flex items-center gap-2 rounded-lg border border-borderSubtle bg-elevated px-4 py-2 text-sm font-medium text-zinc-200 transition hover:border-zinc-500"
            >
              <Globe2 className="h-4 w-4 text-sky-400" /> Compare Side by Side
            </Link>
            <Link
              href="/adr"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-200 transition hover:border-amber-400/60"
            >
              US vs. India Price Gap →
            </Link>
          </div>
        </div>

        {/* Simple 3-Step Guide */}
        <div className="relative mt-6 grid gap-3 border-t border-borderSubtle pt-5 md:grid-cols-3">
          <div className="flex items-start gap-3 rounded-lg bg-canvas/60 p-3.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-500/15 text-sky-300">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-semibold text-zinc-100">1. Last night&apos;s US clue</div>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                US markets close before India opens, often setting the morning mood for related Indian companies.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg bg-canvas/60 p-3.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-500/15 text-amber-300">
              <Scale className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-semibold text-zinc-100">2. Fair currency view</div>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                Switch <strong className="text-zinc-200">₹ INR / $ USD</strong> at the top so rupee and dollar gains are compared honestly.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg bg-canvas/60 p-3.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-violet-500/15 text-violet-300">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-semibold text-zinc-100">3. Spot unusual gaps</div>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                See when an Indian stock falls behind or runs ahead of its global peer — or check exact ADR price gaps.
              </p>
            </div>
          </div>
        </div>

        {/* Overnight Market Mood Strip */}
        <div className="relative mt-4">
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Global Market Mood (Latest Daily Move)
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {macroItems.map((m) => {
              const pos = m.ret_1d_local >= 0;
              return (
                <Link
                  key={m.ticker}
                  href={`/stock/${encodeURIComponent(m.ticker)}`}
                  className="rounded-lg border border-borderSubtle/80 bg-canvas/70 px-3 py-2.5 transition hover:border-zinc-600"
                >
                  <div className="text-[11px] text-zinc-500">
                    {m.name.replace(" Futures", "").replace(" Volatility Index", " VIX")}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                      {m.last_price_local.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                    </span>
                    <span
                      className={`font-mono text-xs font-medium tabular-nums ${
                        pos ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(m.ret_1d_local)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Plain-English Overnight Ripple Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Last Night&apos;s US Moves → Indian Stocks to Watch
            </h2>
            <p className="text-xs text-zinc-400">
              Based on how each Indian stock typically followed its linked US company over the past 90 trading days.
            </p>
          </div>
          <Link href="/pairs" className="text-xs font-medium text-sky-400 hover:text-sky-300">
            See all {snapshot.meta.link_count} linked pairs →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {topRipples.map((r) => {
            const usPos = r.us_1d_pct >= 0;
            const inPos = r.implied_in_move_pct >= 0;
            const strength = strengthLabel(r.lag1_corr_90d);
            const outOfSync = r.divergence_z_20d !== null && Math.abs(r.divergence_z_20d) >= 1.8;

            return (
              <div
                key={`${r.us_ticker}-${r.in_ticker}`}
                className="flex flex-col justify-between rounded-xl border border-borderSubtle bg-surface p-4 transition hover:border-zinc-600"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded bg-elevated px-2 py-0.5 text-zinc-400">{r.sector}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${strength.tone}`}
                      title={`Historical follow-through: beta=${r.lag1_beta_90d?.toFixed(2) ?? "—"}, corr=${r.lag1_corr_90d?.toFixed(2) ?? "—"}`}
                    >
                      {strength.text}
                    </span>
                  </div>

                  {/* Who moved & who follows */}
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/stock/${encodeURIComponent(r.us_ticker)}`}
                        className="font-mono text-sm font-bold text-sky-300 hover:underline"
                      >
                        {r.us_ticker}
                      </Link>
                      <div className="text-[11px] text-zinc-500">
                        {usPos ? "Rose" : "Fell"}{" "}
                        <span className={`font-mono font-semibold ${usPos ? "text-emerald-400" : "text-rose-400"}`}>
                          {formatPct(r.us_1d_pct, false)}
                        </span>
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
                      <div className="max-w-[130px] truncate text-[11px] text-zinc-400">{r.in_name}</div>
                    </div>
                  </div>

                  {/* Single plain-English takeaway box */}
                  <div className="rounded-lg bg-canvas/80 px-3 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400">Typical next-day reaction</span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums ${
                          inPos ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {inPos ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                        {formatPct(r.implied_in_move_pct, false)}
                      </span>
                    </div>
                    <div
                      className="mt-1 text-[11px] text-zinc-500"
                      title={`Formula: US 1D move (${r.us_1d_pct}%) × 90-day sensitivity (${r.lag1_beta_90d?.toFixed(2) ?? "—"})`}
                    >
                      Historical pattern only — not a price prediction.
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-borderSubtle/70 pt-3 text-xs">
                  <span className={outOfSync ? "font-medium text-violet-300" : "text-zinc-500"}>
                    {outOfSync ? "⚡ Out of sync lately" : "Moving in line lately"}
                  </span>
                  <Link
                    href={`/compare?tickers=${encodeURIComponent(r.us_ticker)},${encodeURIComponent(r.in_ticker)}`}
                    className="font-medium text-sky-400 hover:text-sky-300"
                  >
                    Compare →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Out-of-Sync Pairs + Simple Sector Chart */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-borderSubtle bg-surface p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Stocks Out of Sync With Their Global Twin
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Pairs that usually move together, but drifted unusually far apart this month (measured in USD).
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-300">
              {divergences.length} flagged
            </span>
          </div>

          {divergences.length === 0 ? (
            <div className="rounded-lg bg-canvas p-6 text-center text-xs text-zinc-500">
              No big gaps right now — all linked pairs are moving close to their normal range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-borderSubtle text-[11px] uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="pb-2">Linked Pair</th>
                    <th className="pb-2 text-right">1-Month Gap</th>
                    <th className="pb-2 text-right">Who&apos;s Ahead</th>
                    <th className="pb-2 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderSubtle/60">
                  {divergences.map((d) => {
                    const spread = d.ret_spread_20d_usd ?? 0;
                    const indiaAhead = spread >= 0;
                    return (
                      <tr key={`${d.source}-${d.target}-${d.relationship}`} className="hover:bg-elevated/50">
                        <td className="py-2.5 pr-2 font-mono">
                          <span className="text-sky-300">{d.source}</span>
                          <span className="mx-1.5 text-zinc-600">↔</span>
                          <span className="text-amber-300">{d.target}</span>
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono tabular-nums ${
                            indiaAhead ? "text-emerald-400" : "text-rose-400"
                          }`}
                          title={`Statistical gap score (z-score): ${d.divergence_z_20d?.toFixed(2) ?? "—"}σ`}
                        >
                          {formatPct(d.ret_spread_20d_usd)}
                        </td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              indiaAhead
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-sky-500/15 text-sky-300"
                            }`}
                          >
                            {indiaAhead ? "India ahead" : "US ahead"}
                          </span>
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
              India vs. US: Which Sectors Won This Month?
            </h2>
            <p className="text-xs text-zinc-400">
              Average 1-month return across major sectors — both measured fairly in <strong className="text-zinc-200">{currency}</strong>.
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

      {/* Gentle footer guide link */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borderSubtle bg-surface/60 px-5 py-4 text-xs text-zinc-400">
        <span>
          New to DalalWall? Read the 2-minute plain-English guide to how we link stocks and compare currencies.
        </span>
        <Link href="/about" className="font-medium text-sky-400 hover:text-sky-300">
          How it works →
        </Link>
      </section>
    </div>
  );
}
