"use client";

import React, { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CurrencyLens, SymbolRecord } from "@/lib/types";
import { getConvertedHistory } from "@/lib/data";

const SERIES_COLORS = ["#f59e0b", "#38bdf8", "#a78bfa", "#34d399"];

interface NormalizedChartProps {
  symbols: SymbolRecord[];
  currency: CurrencyLens;
  mode: "normalized" | "price";
  rangeDays: 20 | 60 | 120;
  height?: number;
}

export function NormalizedChart({
  symbols,
  currency,
  mode,
  rangeDays,
  height = 320,
}: NormalizedChartProps) {
  const data = useMemo(() => {
    if (symbols.length === 0) return [];
    const converted = symbols.map((s) => ({
      ticker: s.ticker,
      hist: getConvertedHistory(s, currency).slice(-rangeDays),
    }));
    const dateSet = new Set<string>();
    converted.forEach((c) => c.hist.forEach(([d]) => dateSet.add(d)));
    const dates = Array.from(dateSet).sort();

    const maps = converted.map((c) => new Map(c.hist));
    const bases = converted.map((c) => (c.hist.length > 0 ? c.hist[0][1] : 1));

    return dates.map((d) => {
      const row: Record<string, string | number> = { date: d };
      converted.forEach((c, idx) => {
        const val = maps[idx].get(d);
        if (val !== undefined) {
          row[c.ticker] =
            mode === "normalized" && bases[idx] > 0
              ? Number(((val / bases[idx]) * 100).toFixed(2))
              : Number(val.toFixed(2));
        }
      });
      return row;
    });
  }, [symbols, currency, mode, rangeDays]);

  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-borderSubtle bg-surface text-xs text-zinc-500">
        Select at least one symbol to render chart.
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="#27272e" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#71717a", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#27272e" }}
            minTickGap={32}
            tickFormatter={(v: string) => v.slice(5)}
          />
          <YAxis
            tick={{ fill: "#71717a", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            domain={["auto", "auto"]}
            width={56}
            tickFormatter={(v: number) =>
              mode === "normalized" ? `${v}` : `${currency === "INR" ? "₹" : "$"}${v.toLocaleString()}`
            }
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#18181d",
              border: "1px solid #27272e",
              borderRadius: "8px",
              fontSize: "12px",
              color: "#f4f4f5",
            }}
            labelStyle={{ color: "#a1a1aa", marginBottom: 4 }}
            formatter={(val: unknown, name: string) => {
              const num = Number(val);
              if (mode === "normalized") {
                const diff = num - 100;
                return [`${num.toFixed(2)} (${diff >= 0 ? "+" : ""}${diff.toFixed(2)}%)`, name];
              }
              return [
                `${currency === "INR" ? "₹" : "$"}${num.toLocaleString(
                  currency === "INR" ? "en-IN" : "en-US",
                  { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                )}`,
                name,
              ];
            }}
          />
          {symbols.length > 1 && <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />}
          {symbols.map((s, idx) => (
            <Line
              key={s.ticker}
              type="monotone"
              dataKey={s.ticker}
              name={`${s.ticker} (${s.country})`}
              stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
