"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PairScatterMap, type ScatterDatum } from "@/components/PairScatterMap";
import { formatPct, getSnapshot, getSymbolMap } from "@/lib/data";

export default function PairsPage() {
  const snapshot = getSnapshot();
  const symMap = useMemo(() => getSymbolMap(), []);
  const [sector, setSector] = useState("ALL");

  const enriched = useMemo(() => {
    const metricMap = new Map(
      snapshot.pair_metrics.map((m) => [`${m.source}__${m.target}__${m.relationship}`, m])
    );
    return snapshot.links.map((link) => {
      const src = symMap.get(link.source);
      const tgt = symMap.get(link.target);
      const metric = metricMap.get(`${link.source}__${link.target}__${link.relationship}`);
      return {
        link,
        src,
        tgt,
        metric,
        sector: tgt?.sector ?? src?.sector ?? "Other",
      };
    });
  }, [snapshot.links, snapshot.pair_metrics, symMap]);

  const sectors = useMemo(() => {
    const set = new Set(enriched.map((e) => e.sector));
    return ["ALL", ...Array.from(set).sort()];
  }, [enriched]);

  const filtered = sector === "ALL" ? enriched : enriched.filter((e) => e.sector === sector);

  const scatterData: ScatterDatum[] = useMemo(
    () =>
      filtered
        .filter((e) => e.metric?.corr_90d !== null && e.metric?.corr_90d !== undefined && e.metric?.divergence_z_20d !== null && e.metric?.divergence_z_20d !== undefined)
        .map((e) => ({
          pairLabel: `${e.link.source} → ${e.link.target}`,
          source: e.link.source,
          target: e.link.target,
          sector: e.sector,
          relationship: e.link.relationship,
          corr: Number(e.metric!.corr_90d!.toFixed(3)),
          divZ: Number(e.metric!.divergence_z_20d!.toFixed(2)),
          absZ: Math.max(0.4, Math.abs(e.metric!.divergence_z_20d!)),
        })),
    [filtered]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Cross-Border Twin Explorer</h1>
        <p className="mt-1 text-sm text-zinc-400">
          {snapshot.meta.link_count} curated, explainable links connecting global peers, customers, suppliers, and macro drivers to NSE leaders.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {sectors.map((sec) => (
          <button
            key={sec}
            onClick={() => setSector(sec)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              sector === sec
                ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                : "border-borderSubtle bg-surface text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {sec === "ALL" ? "All Sectors" : sec}
          </button>
        ))}
      </div>

      <PairScatterMap data={scatterData} />

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map(({ link, src, tgt, metric, sector: sec }) => {
          const corr = metric?.corr_90d ?? 0;
          const corrPct = Math.min(100, Math.round(Math.abs(corr) * 100));
          const divZ = metric?.divergence_z_20d;
          return (
            <div
              key={`${link.source}-${link.target}-${link.relationship}`}
              className="flex flex-col justify-between rounded-xl border border-borderSubtle bg-surface p-5 transition hover:border-zinc-600"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="rounded bg-elevated px-2 py-0.5 text-zinc-400">{sec}</span>
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-borderSubtle px-2 py-0.5 capitalize text-zinc-300">
                      {link.relationship.replace("_", " ")}
                    </span>
                    {divZ !== null && divZ !== undefined && Math.abs(divZ) >= 1.8 && (
                      <span className="rounded bg-violet-500/20 px-2 py-0.5 font-mono font-semibold text-violet-300">
                        {divZ > 0 ? "+" : ""}{divZ.toFixed(2)}σ
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Link href={`/stock/${encodeURIComponent(link.source)}`} className="group">
                    <div className="font-mono text-base font-bold text-sky-300 group-hover:underline">{link.source}</div>
                    <div className="text-xs text-zinc-400">{src?.name}</div>
                  </Link>
                  <ArrowRight className="h-4 w-4 shrink-0 text-zinc-600" />
                  <Link href={`/stock/${encodeURIComponent(link.target)}`} className="group">
                    <div className="font-mono text-base font-bold text-amber-300 group-hover:underline">{link.target}</div>
                    <div className="text-xs text-zinc-400">{tgt?.name}</div>
                  </Link>
                </div>

                <p className="text-xs leading-relaxed text-zinc-400">{link.rationale}</p>

                <div className="grid grid-cols-3 gap-3 rounded-lg bg-canvas/80 p-3 text-xs">
                  <div>
                    <div className="text-[10px] text-zinc-500">90D Corr</div>
                    <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-100">
                      {metric?.corr_90d?.toFixed(2) ?? "—"}
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                      <div
                        className={`h-full rounded-full ${corr >= 0 ? "bg-sky-400" : "bg-rose-400"}`}
                        style={{ width: `${corrPct}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500">Lag-1 β</div>
                    <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-100">
                      {metric?.lag1_beta_90d?.toFixed(2) ?? "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500">20D Spread</div>
                    <div
                      className={`mt-0.5 font-mono font-semibold tabular-nums ${
                        (metric?.ret_spread_20d_usd ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatPct(metric?.ret_spread_20d_usd)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex justify-end border-t border-borderSubtle/70 pt-3">
                <Link
                  href={`/compare?tickers=${encodeURIComponent(link.source)},${encodeURIComponent(link.target)}`}
                  className="text-xs font-medium text-sky-400 hover:text-sky-300"
                >
                  Open overlay chart →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
