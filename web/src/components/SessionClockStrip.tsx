"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getSnapshot, formatPct } from "@/lib/data";

function getMarketSession(tz: string, openMin: number, closeMin: number) {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const totalMin = (hour % 24) * 60 + minute;
  const isWeekday = !["Sat", "Sun"].includes(weekday);
  const isOpen = isWeekday && totalMin >= openMin && totalMin < closeMin;
  return {
    isOpen,
    timeLabel: `${String(hour % 24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function SessionClockStrip() {
  const pathname = usePathname();
  const snapshot = getSnapshot();
  const [sessions, setSessions] = useState<{
    in: { isOpen: boolean; timeLabel: string };
    us: { isOpen: boolean; timeLabel: string };
  } | null>(null);

  useEffect(() => {
    const update = () => {
      setSessions({
        in: getMarketSession("Asia/Kolkata", 9 * 60 + 15, 15 * 60 + 30),
        us: getMarketSession("America/New_York", 9 * 60 + 30, 16 * 60),
      });
    };
    update();
    const id = window.setInterval(update, 30000);
    return () => window.clearInterval(id);
  }, []);

  if (pathname === "/") return null;

  const benchTickers = ["^NSEI", "^BSESN", "^CNXIT", "^GSPC", "^IXIC", "^TNX", "BZ=F"];
  const benches = benchTickers
    .map((t) => snapshot.symbols.find((s) => s.ticker === t))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <div className="border-b border-borderSubtle bg-surface/70">
      <div className="mx-auto flex max-w-7xl items-center gap-4 overflow-x-auto px-4 py-2 text-xs sm:px-6">
        <div className="flex shrink-0 items-center gap-3 border-r border-borderSubtle pr-4">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                sessions?.in.isOpen ? "bg-emerald-400 shadow-[0_0_6px_#34d399]" : "bg-zinc-600"
              }`}
            />
            <span className="font-medium text-amber-300">NSE</span>
            <span className="tabular-nums text-zinc-400">
              {sessions ? `${sessions.in.timeLabel} IST` : "IST"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                sessions?.us.isOpen ? "bg-emerald-400 shadow-[0_0_6px_#34d399]" : "bg-zinc-600"
              }`}
            />
            <span className="font-medium text-sky-300">US</span>
            <span className="tabular-nums text-zinc-400">
              {sessions ? `${sessions.us.timeLabel} ET` : "ET"}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 border-r border-borderSubtle pr-4">
          <span className="text-zinc-500">USD/INR</span>
          <span className="font-mono font-semibold tabular-nums text-zinc-100">
            ₹{snapshot.meta.latest_usdinr.toFixed(2)}
          </span>
          <span
            className={`tabular-nums ${
              snapshot.meta.usdinr_1d_pct >= 0 ? "text-amber-400" : "text-emerald-400"
            }`}
          >
            {formatPct(snapshot.meta.usdinr_1d_pct, false)}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {benches.map((b) => {
            const pos = b.ret_1d_local >= 0;
            return (
              <Link
                key={b.ticker}
                href={`/stock/${encodeURIComponent(b.ticker)}`}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white"
              >
                <span className="text-zinc-400">{b.name.replace("NIFTY ", "N").replace(" Composite", "")}</span>
                <span
                  className={`font-mono font-medium tabular-nums ${
                    pos ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatPct(b.ret_1d_local)}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
