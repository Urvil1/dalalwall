"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Download, RotateCcw, Star } from "lucide-react";
import { useCurrencyLens } from "@/components/CurrencyLensContext";
import { useWatchlist } from "@/components/WatchlistContext";
import { MiniSparkline } from "@/components/MiniSparkline";
import {
  convertPrice,
  formatMarketCap,
  formatMoney,
  formatPct,
  getAvgCorrByTicker,
  getBestDivergenceByTicker,
  getConvertedHistory,
  getFxAdjustedReturn,
  getSnapshot,
} from "@/lib/data";

type SortKey = "ticker" | "mcap" | "pe" | "roe" | "rev" | "ret20" | "ret60" | "corr" | "divZ";
type PresetKey = "all" | "watchlist" | "laggards" | "india_value" | "fx_winners";

function ScreenerInner() {
  const searchParams = useSearchParams();
  const { currency } = useCurrencyLens();
  const watchlist = useWatchlist();
  const snapshot = getSnapshot();

  const [market, setMarket] = useState<"ALL" | "IN" | "US">(() => {
    const m = searchParams.get("mkt")?.toUpperCase();
    return m === "IN" || m === "US" ? m : "ALL";
  });
  const [sector, setSector] = useState<string>(() => searchParams.get("sec") || "ALL");
  const [maxPe, setMaxPe] = useState<string>(() => searchParams.get("pe") || "");
  const [minRoe, setMinRoe] = useState<string>(() => searchParams.get("roe") || "");
  const [minAbsDivZ, setMinAbsDivZ] = useState<string>(() => searchParams.get("z") || "");
  const [search, setSearch] = useState<string>(() => searchParams.get("q") || "");
  const [preset, setPreset] = useState<PresetKey>(() => {
    const p = searchParams.get("preset") as PresetKey | null;
    return p && ["all", "watchlist", "laggards", "india_value", "fx_winners"].includes(p) ? p : "all";
  });
  const [sortKey, setSortKey] = useState<SortKey>("mcap");
  const [sortDesc, setSortDesc] = useState(true);

  // Sync active filters to URL for shareable screener links
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const setOrDel = (k: string, v: string, def = "") => {
        if (v && v !== def) url.searchParams.set(k, v);
        else url.searchParams.delete(k);
      };
      setOrDel("mkt", market, "ALL");
      setOrDel("sec", sector, "ALL");
      setOrDel("pe", maxPe);
      setOrDel("roe", minRoe);
      setOrDel("z", minAbsDivZ);
      setOrDel("q", search);
      setOrDel("preset", preset, "all");
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore
    }
  }, [market, sector, maxPe, minRoe, minAbsDivZ, search, preset]);

  const divMap = useMemo(() => getBestDivergenceByTicker(), []);
  const corrMap = useMemo(() => getAvgCorrByTicker(), []);

  const sectors = useMemo(() => {
    const s = new Set(snapshot.symbols.filter((x) => !x.is_benchmark).map((x) => x.sector));
    return ["ALL", ...Array.from(s).sort()];
  }, [snapshot.symbols]);

  const rows = useMemo(() => {
    const base = snapshot.symbols
      .filter((s) => !s.is_benchmark && (s.country === "IN" || s.country === "US"))
      .map((s) => {
        const spark = getConvertedHistory(s, currency).slice(-20).map(([, p]) => p);
        return {
          ...s,
          displayPrice: convertPrice(s.last_price_local, s.currency, currency),
          ret20: getFxAdjustedReturn(s, currency, 20),
          ret60: getFxAdjustedReturn(s, currency, 60),
          avgCorr: corrMap.get(s.ticker) ?? null,
          divZ: divMap.get(s.ticker) ?? null,
          spark,
        };
      });

    const filtered = base.filter((r) => {
      if (preset === "watchlist" && !watchlist.has(r.ticker)) return false;
      if (market !== "ALL" && r.country !== market) return false;
      if (sector !== "ALL" && r.sector !== sector) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!r.ticker.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q)) return false;
      }
      if (maxPe && (r.pe_ratio === null || r.pe_ratio > Number(maxPe))) return false;
      if (minRoe && (r.roe === null || r.roe * 100 < Number(minRoe))) return false;
      if (minAbsDivZ && (r.divZ === null || Math.abs(r.divZ) < Number(minAbsDivZ))) return false;
      return true;
    });

    filtered.sort((a, b) => {
      const val = (item: typeof a): number | string => {
        switch (sortKey) {
          case "ticker": return item.ticker;
          case "mcap": return item.market_cap_usd_b ?? -Infinity;
          case "pe": return item.pe_ratio ?? Infinity;
          case "roe": return item.roe ?? -Infinity;
          case "rev": return item.rev_growth_yoy ?? -Infinity;
          case "ret20": return item.ret20;
          case "ret60": return item.ret60;
          case "corr": return item.avgCorr ?? -Infinity;
          case "divZ": return item.divZ !== null ? Math.abs(item.divZ) : -Infinity;
        }
      };
      const av = val(a);
      const bv = val(b);
      if (typeof av === "string" && typeof bv === "string") {
        return sortDesc ? bv.localeCompare(av) : av.localeCompare(bv);
      }
      return sortDesc ? Number(bv) - Number(av) : Number(av) - Number(bv);
    });

    return filtered;
  }, [snapshot.symbols, currency, market, sector, search, maxPe, minRoe, minAbsDivZ, sortKey, sortDesc, corrMap, divMap, preset, watchlist]);

  const applyPreset = (p: PresetKey) => {
    setPreset(p);
    setSearch("");
    setSector("ALL");
    if (p === "all" || p === "watchlist") {
      setMarket("ALL"); setMaxPe(""); setMinRoe(""); setMinAbsDivZ("");
      setSortKey("mcap"); setSortDesc(true);
    } else if (p === "laggards") {
      setMarket("IN"); setMaxPe(""); setMinRoe(""); setMinAbsDivZ("1.5");
      setSortKey("divZ"); setSortDesc(true);
    } else if (p === "india_value") {
      setMarket("IN"); setMaxPe("28"); setMinRoe("15"); setMinAbsDivZ("");
      setSortKey("pe"); setSortDesc(false);
    } else if (p === "fx_winners") {
      setMarket("ALL"); setMaxPe(""); setMinRoe(""); setMinAbsDivZ("");
      setSortKey("ret60"); setSortDesc(true);
    }
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d);
    else { setSortKey(key); setSortDesc(true); }
  };

  const exportCsv = () => {
    const header = ["Ticker", "Name", "Country", "Sector", `Price_${currency}`, "MCap_USD_B", "PE", "ROE_Pct", "RevGrowth_Pct", `Ret20D_${currency}_Pct`, `Ret60D_${currency}_Pct`, "AvgTwinCorr", "DivZ20D"];
    const lines = rows.map((r) => [
      r.ticker,
      `"${r.name}"`,
      r.country,
      `"${r.sector}"`,
      r.displayPrice.toFixed(2),
      r.market_cap_usd_b ?? "",
      r.pe_ratio ?? "",
      r.roe !== null ? (r.roe * 100).toFixed(2) : "",
      r.rev_growth_yoy !== null ? (r.rev_growth_yoy * 100).toFixed(2) : "",
      (r.ret20 * 100).toFixed(2),
      (r.ret60 * 100).toFixed(2),
      r.avgCorr !== null ? r.avgCorr.toFixed(3) : "",
      r.divZ !== null ? r.divZ.toFixed(2) : "",
    ].join(","));
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dalalwall-screener-${currency.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const Th = ({ label, k, align = "right" }: { label: string; k: SortKey; align?: "left" | "right" }) => (
    <th
      onClick={() => toggleSort(k)}
      className={`cursor-pointer select-none whitespace-nowrap px-3 py-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 transition hover:text-zinc-100 ${
        align === "left" ? "text-left" : "text-right"
      }`}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <ArrowUpDown className={`h-3 w-3 ${sortKey === k ? "text-sky-400" : "text-zinc-600"}`} />
      </span>
    </th>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Unified NSE + US Screener</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Filter Indian and US equities together in <strong className="text-zinc-200">{currency}</strong>. Active filters sync to the URL for easy sharing.
          </p>
        </div>
        <button
          onClick={exportCsv}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-borderSubtle bg-elevated px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-500"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "All Stocks"],
            ["watchlist", `My Watchlist (${watchlist.tickers.length})`],
            ["laggards", "Divergent India Twins (|z| ≥ 1.5)"],
            ["india_value", "Quality India Value (P/E ≤ 28, ROE ≥ 15%)"],
            ["fx_winners", `60D ${currency}-Adjusted Winners`],
          ] as [PresetKey, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => applyPreset(k)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              preset === k
                ? k === "watchlist"
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                  : "border-sky-500/50 bg-sky-500/15 text-sky-300"
                : "border-borderSubtle bg-surface text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {k === "watchlist" && <Star className="h-3 w-3 fill-current" />}
            {label}
          </button>
        ))}
        <button
          onClick={() => applyPreset("all")}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs text-zinc-500 hover:text-zinc-300"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 rounded-xl border border-borderSubtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-6">
        <label className="space-y-1 text-xs">
          <span className="text-zinc-500">Market</span>
          <select
            value={market}
            onChange={(e) => setMarket(e.target.value as "ALL" | "IN" | "US")}
            className="w-full rounded-md border border-borderSubtle bg-canvas px-2.5 py-1.5 text-zinc-100 outline-none focus:border-sky-500"
          >
            <option value="ALL">Both (India + US)</option>
            <option value="IN">India (NSE)</option>
            <option value="US">United States</option>
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-zinc-500">Sector</span>
          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="w-full rounded-md border border-borderSubtle bg-canvas px-2.5 py-1.5 text-zinc-100 outline-none focus:border-sky-500"
          >
            {sectors.map((sec) => (
              <option key={sec} value={sec}>
                {sec === "ALL" ? "All Sectors" : sec}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-zinc-500">Search</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ticker or name..."
            className="w-full rounded-md border border-borderSubtle bg-canvas px-2.5 py-1.5 text-zinc-100 outline-none focus:border-sky-500"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-zinc-500">Max P/E</span>
          <input
            type="number"
            value={maxPe}
            onChange={(e) => setMaxPe(e.target.value)}
            placeholder="e.g. 30"
            className="w-full rounded-md border border-borderSubtle bg-canvas px-2.5 py-1.5 text-zinc-100 outline-none focus:border-sky-500"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-zinc-500">Min ROE (%)</span>
          <input
            type="number"
            value={minRoe}
            onChange={(e) => setMinRoe(e.target.value)}
            placeholder="e.g. 15"
            className="w-full rounded-md border border-borderSubtle bg-canvas px-2.5 py-1.5 text-zinc-100 outline-none focus:border-sky-500"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-zinc-500">Min |Div Z| (σ)</span>
          <input
            type="number"
            step="0.1"
            value={minAbsDivZ}
            onChange={(e) => setMinAbsDivZ(e.target.value)}
            placeholder="e.g. 1.5"
            className="w-full rounded-md border border-borderSubtle bg-canvas px-2.5 py-1.5 text-zinc-100 outline-none focus:border-sky-500"
          />
        </label>
      </div>

      {/* Results Table */}
      <div className="overflow-hidden rounded-xl border border-borderSubtle bg-surface">
        <div className="flex items-center justify-between border-b border-borderSubtle px-4 py-2.5 text-xs text-zinc-400">
          <span>
            Showing <strong className="text-zinc-100">{rows.length}</strong> equities
          </span>
          <span>
            Units: <strong className="text-zinc-200">{currency}</strong> · Star rows to build a local watchlist
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-borderSubtle bg-canvas/50">
              <tr>
                <th className="w-8 px-2 py-2.5" aria-label="Watchlist" />
                <Th label="Ticker" k="ticker" align="left" />
                <th className="px-3 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-zinc-400">Mkt</th>
                <th className="px-3 py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-zinc-400">20D Trend</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-zinc-400">Price</th>
                <Th label="MCap" k="mcap" />
                <Th label="P/E" k="pe" />
                <Th label="ROE" k="roe" />
                <Th label="Rev YoY" k="rev" />
                <Th label="20D %" k="ret20" />
                <Th label="60D %" k="ret60" />
                <Th label="Twin r" k="corr" />
                <Th label="Div Z" k="divZ" />
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSubtle/60">
              {rows.map((r) => {
                const starred = watchlist.has(r.ticker);
                return (
                  <tr key={r.ticker} className="transition hover:bg-elevated/60">
                    <td className="px-2 py-2.5 text-center">
                      <button
                        onClick={() => watchlist.toggle(r.ticker)}
                        aria-label={starred ? `Remove ${r.ticker} from watchlist` : `Add ${r.ticker} to watchlist`}
                        className="text-zinc-600 transition hover:text-amber-300"
                      >
                        <Star className={`h-3.5 w-3.5 ${starred ? "fill-amber-400 text-amber-400" : ""}`} />
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <Link href={`/stock/${encodeURIComponent(r.ticker)}`} className="group block">
                        <span className="font-mono font-semibold text-zinc-100 group-hover:text-sky-400">
                          {r.ticker}
                        </span>
                        <span className="block max-w-[155px] truncate text-[11px] text-zinc-500">{r.name}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          r.country === "IN" ? "bg-amber-500/15 text-amber-300" : "bg-sky-500/15 text-sky-300"
                        }`}
                      >
                        {r.country}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-center">
                        <MiniSparkline values={r.spark} positive={r.ret20 >= 0} width={68} height={22} />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-zinc-100">
                      {formatMoney(r.displayPrice, currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-zinc-300">
                      {formatMarketCap(r.market_cap_usd_b, currency)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-300">
                      {r.pe_ratio?.toFixed(1) ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-300">
                      {r.roe !== null ? `${(r.roe * 100).toFixed(1)}%` : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-300">
                      {formatPct(r.rev_growth_yoy, true, 1)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-medium tabular-nums ${
                        r.ret20 >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(r.ret20)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-medium tabular-nums ${
                        r.ret60 >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(r.ret60)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-300">
                      {r.avgCorr !== null ? r.avgCorr.toFixed(2) : "—"}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        r.divZ !== null && Math.abs(r.divZ) >= 1.8 ? "text-violet-300" : "text-zinc-400"
                      }`}
                    >
                      {r.divZ !== null ? `${r.divZ > 0 ? "+" : ""}${r.divZ.toFixed(2)}σ` : "—"}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={13} className="px-4 py-10 text-center text-zinc-500">
                    {preset === "watchlist"
                      ? "Your watchlist is empty. Click the star next to any NSE or US stock to track it here."
                      : "No stocks match the active filters. Click Reset to widen your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function ScreenerPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-zinc-500">Loading screener...</div>}>
      <ScreenerInner />
    </Suspense>
  );
}
