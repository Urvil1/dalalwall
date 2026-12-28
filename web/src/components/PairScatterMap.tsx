"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

export interface ScatterDatum {
  pairLabel: string;
  source: string;
  target: string;
  sector: string;
  relationship: string;
  corr: number;
  divZ: number;
  absZ: number;
}

interface PairScatterMapProps {
  data: ScatterDatum[];
}

export function PairScatterMap({ data }: PairScatterMapProps) {
  const router = useRouter();

  const normalPts = data.filter((d) => Math.abs(d.divZ) < 1.8);
  const alertPts = data.filter((d) => Math.abs(d.divZ) >= 1.8);

  if (data.length === 0) return null;

  return (
    <div className="rounded-xl border border-borderSubtle bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Correlation vs. Divergence Map
          </h2>
          <p className="text-xs text-zinc-400">
            High-correlation pairs outside <code className="font-mono text-violet-300">±1.8σ</code> are prime divergence candidates. Click any dot to open its overlay chart.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Normal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Divergence (≥1.8σ)
          </span>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 18, bottom: 16, left: 0 }}>
            <CartesianGrid stroke="#27272e" strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="corr"
              name="90D Correlation"
              domain={[-0.6, 1]}
              tick={{ fill: "#71717a", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#27272e" }}
              label={{ value: "90D Correlation (r)", position: "insideBottom", offset: -10, fill: "#a1a1aa", fontSize: 11 }}
            />
            <YAxis
              type="number"
              dataKey="divZ"
              name="Divergence Z"
              domain={["auto", "auto"]}
              tick={{ fill: "#71717a", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${v}σ`}
              width={48}
            />
            <ZAxis type="number" dataKey="absZ" range={[60, 220]} />
            <ReferenceArea y1={-1.8} y2={1.8} fill="#3f3f46" fillOpacity={0.12} />
            <ReferenceLine y={1.8} stroke="#a78bfa" strokeDasharray="4 4" strokeOpacity={0.6} />
            <ReferenceLine y={-1.8} stroke="#a78bfa" strokeDasharray="4 4" strokeOpacity={0.6} />
            <ReferenceLine y={0} stroke="#52525b" />
            <Tooltip
              cursor={{ strokeDasharray: "3 3", stroke: "#52525b" }}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const d = payload[0].payload as ScatterDatum;
                return (
                  <div className="rounded-lg border border-borderSubtle bg-elevated px-3 py-2 text-xs shadow-xl">
                    <div className="font-mono font-semibold text-zinc-100">{d.pairLabel}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      {d.sector} · {d.relationship.replace("_", " ")}
                    </div>
                    <div className="mt-1.5 flex gap-3 font-mono text-[11px]">
                      <span className="text-sky-300">r = {d.corr.toFixed(2)}</span>
                      <span className={Math.abs(d.divZ) >= 1.8 ? "text-violet-300" : "text-zinc-200"}>
                        z = {d.divZ > 0 ? "+" : ""}{d.divZ.toFixed(2)}σ
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Scatter
              name="Normal"
              data={normalPts}
              fill="#38bdf8"
              fillOpacity={0.8}
              className="cursor-pointer"
              onClick={(pt) => {
                const d = pt as unknown as ScatterDatum;
                if (d?.source && d?.target) {
                  router.push(`/compare?tickers=${encodeURIComponent(d.source)},${encodeURIComponent(d.target)}`);
                }
              }}
            />
            <Scatter
              name="Divergence"
              data={alertPts}
              fill="#a78bfa"
              fillOpacity={0.95}
              className="cursor-pointer"
              onClick={(pt) => {
                const d = pt as unknown as ScatterDatum;
                if (d?.source && d?.target) {
                  router.push(`/compare?tickers=${encodeURIComponent(d.source)},${encodeURIComponent(d.target)}`);
                }
              }}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
