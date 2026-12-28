import rawSnapshot from "@/data/snapshot.json";
import type { BridgeSnapshot, CurrencyLens, PairMetric, SymbolLink, SymbolRecord } from "./types";

const snapshot = rawSnapshot as unknown as BridgeSnapshot;

const fxMap = new Map<string, number>(snapshot.fx_history);
const sortedFxDates = snapshot.fx_history.map(([d]) => d);

export function getSnapshot(): BridgeSnapshot {
  return snapshot;
}

export function getSymbolMap(): Map<string, SymbolRecord> {
  return new Map(snapshot.symbols.map((s) => [s.ticker, s]));
}

export function getSymbol(ticker: string): SymbolRecord | undefined {
  const decoded = decodeURIComponent(ticker).toUpperCase();
  return snapshot.symbols.find((s) => s.ticker.toUpperCase() === decoded);
}

export function getLinksForSymbol(ticker: string): { link: SymbolLink; metric?: PairMetric; peer?: SymbolRecord; direction: "outbound" | "inbound" }[] {
  const symMap = getSymbolMap();
  const metricMap = new Map(
    snapshot.pair_metrics.map((m) => [`${m.source}__${m.target}__${m.relationship}`, m])
  );
  const results: { link: SymbolLink; metric?: PairMetric; peer?: SymbolRecord; direction: "outbound" | "inbound" }[] = [];
  for (const link of snapshot.links) {
    if (link.source === ticker) {
      results.push({
        link,
        metric: metricMap.get(`${link.source}__${link.target}__${link.relationship}`),
        peer: symMap.get(link.target),
        direction: "outbound",
      });
    } else if (link.target === ticker) {
      results.push({
        link,
        metric: metricMap.get(`${link.source}__${link.target}__${link.relationship}`),
        peer: symMap.get(link.source),
        direction: "inbound",
      });
    }
  }
  return results.sort((a, b) => Math.abs(b.metric?.corr_90d ?? 0) - Math.abs(a.metric?.corr_90d ?? 0));
}

export function getFxRateForDate(dateStr: string): number {
  const exact = fxMap.get(dateStr);
  if (exact) return exact;
  let lo = 0;
  let hi = sortedFxDates.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (sortedFxDates[mid] <= dateStr) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (ans >= 0) return fxMap.get(sortedFxDates[ans]) ?? snapshot.meta.latest_usdinr;
  return snapshot.meta.latest_usdinr;
}

export function convertPrice(
  value: number,
  fromCurrency: "INR" | "USD",
  toLens: CurrencyLens,
  fxRate: number = snapshot.meta.latest_usdinr
): number {
  if (fromCurrency === toLens) return value;
  return fromCurrency === "INR" ? value / fxRate : value * fxRate;
}

export function getConvertedHistory(symbol: SymbolRecord, lens: CurrencyLens): [string, number][] {
  if (symbol.currency === lens || symbol.exchange === "FX" || symbol.ticker === "^TNX" || symbol.sector === "Volatility") {
    return symbol.history;
  }
  return symbol.history.map(([d, p]) => [d, convertPrice(p, symbol.currency, lens, getFxRateForDate(d))]);
}

export function getFxAdjustedReturn(symbol: SymbolRecord, lens: CurrencyLens, days: 20 | 60 | 120): number {
  const localMap = { 20: symbol.ret_20d_local, 60: symbol.ret_60d_local, 120: symbol.ret_120d_local };
  if (symbol.currency === lens || symbol.exchange === "FX" || symbol.sector === "Volatility" || symbol.ticker === "^TNX") {
    return localMap[days];
  }
  const hist = getConvertedHistory(symbol, lens);
  if (hist.length <= days) return localMap[days];
  const latest = hist[hist.length - 1][1];
  const base = hist[hist.length - 1 - days][1];
  return base > 0 ? latest / base - 1 : localMap[days];
}

export function formatMoney(value: number, currency: CurrencyLens, decimals = 2): string {
  const sym = currency === "INR" ? "₹" : "$";
  return `${sym}${value.toLocaleString(currency === "INR" ? "en-IN" : "en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatMarketCap(mcapUsdB: number | null, lens: CurrencyLens, fx = snapshot.meta.latest_usdinr): string {
  if (mcapUsdB === null) return "—";
  if (lens === "USD") {
    return mcapUsdB >= 1000 ? `$${(mcapUsdB / 1000).toFixed(2)}T` : `$${mcapUsdB.toFixed(1)}B`;
  }
  // 1 billion USD = 100 crore * fx
  const inrCr = mcapUsdB * 100 * fx;
  if (inrCr >= 100000) return `₹${(inrCr / 100000).toFixed(2)}L Cr`;
  return `₹${Math.round(inrCr).toLocaleString("en-IN")} Cr`;
}

export function formatPct(val: number | null | undefined, isRatio = true, digits = 2): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  const pct = isRatio ? val * 100 : val;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(digits)}%`;
}

export function getBestDivergenceByTicker(): Map<string, number> {
  const map = new Map<string, number>();
  for (const m of snapshot.pair_metrics) {
    if (m.divergence_z_20d === null) continue;
    for (const t of [m.source, m.target]) {
      const prev = map.get(t);
      if (prev === undefined || Math.abs(m.divergence_z_20d) > Math.abs(prev)) {
        map.set(t, m.divergence_z_20d);
      }
    }
  }
  return map;
}

export function getAvgCorrByTicker(): Map<string, number> {
  const buckets = new Map<string, number[]>();
  for (const m of snapshot.pair_metrics) {
    if (m.corr_90d === null) continue;
    for (const t of [m.source, m.target]) {
      const arr = buckets.get(t) ?? [];
      arr.push(m.corr_90d);
      buckets.set(t, arr);
    }
  }
  const out = new Map<string, number>();
  for (const [t, arr] of buckets.entries()) {
    out.set(t, arr.reduce((a, b) => a + b, 0) / arr.length);
  }
  return out;
}
