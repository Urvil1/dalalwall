"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, Search, X } from "lucide-react";
import { useCurrencyLens } from "./CurrencyLensContext";
import { getSnapshot } from "@/lib/data";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/bridge", label: "Bridge" },
  { href: "/screener", label: "Screener" },
  { href: "/pairs", label: "Pairs" },
  { href: "/adr", label: "ADRs" },
  { href: "/compare", label: "Compare" },
  { href: "/about", label: "About" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { currency, setCurrency } = useCurrencyLens();
  const snapshot = getSnapshot();

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return snapshot.symbols.filter((s) => !s.is_benchmark).slice(0, 8);
    return snapshot.symbols
      .filter(
        (s) =>
          s.ticker.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.sector.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [query, snapshot.symbols]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-borderSubtle bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-zinc-100">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-amber-500/90 via-zinc-700 to-sky-500/90 text-xs font-bold text-white shadow-sm">
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm sm:text-base">
              Dalal<span className="text-sky-400">Wall</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-elevated text-zinc-100"
                      : "text-zinc-400 hover:bg-surface hover:text-zinc-200"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Quick Search */}
          <div ref={searchRef} className="relative">
            <div className="flex items-center gap-2 rounded-md border border-borderSubtle bg-surface px-2.5 py-1.5 text-xs text-zinc-400 focus-within:border-sky-500/60">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                placeholder="Search NSE / US..."
                className="w-28 bg-transparent text-xs text-zinc-100 placeholder-zinc-500 outline-none sm:w-44"
              />
              {query ? (
                <button onClick={() => setQuery("")} aria-label="Clear search">
                  <X className="h-3.5 w-3.5 text-zinc-500 hover:text-zinc-300" />
                </button>
              ) : (
                <kbd className="hidden rounded border border-borderSubtle px-1 text-[10px] text-zinc-500 sm:inline">
                  Ctrl K
                </kbd>
              )}
            </div>

            {open && (
              <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-lg border border-borderSubtle bg-elevated shadow-2xl sm:w-80">
                <div className="max-h-72 overflow-y-auto p-1">
                  {matches.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-zinc-500">
                      No matching symbols in universe.
                    </div>
                  ) : (
                    matches.map((s) => (
                      <button
                        key={s.ticker}
                        onClick={() => {
                          setOpen(false);
                          setQuery("");
                          router.push(`/stock/${encodeURIComponent(s.ticker)}`);
                        }}
                        className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs transition-colors hover:bg-zinc-800"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-zinc-100">{s.ticker}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                s.country === "IN"
                                  ? "bg-amber-500/15 text-amber-400"
                                  : s.country === "US"
                                  ? "bg-sky-500/15 text-sky-400"
                                  : "bg-zinc-700/40 text-zinc-300"
                              }`}
                            >
                              {s.exchange}
                            </span>
                          </div>
                          <div className="truncate text-zinc-400">{s.name}</div>
                        </div>
                        <span className="shrink-0 text-[10px] text-zinc-500">{s.sector}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Global Currency Lens Toggle */}
          <div
            className="flex items-center rounded-md border border-borderSubtle bg-surface p-0.5"
            title={`Currency Lens: Converts all prices, market caps & returns using USD/INR ${snapshot.meta.latest_usdinr.toFixed(2)}`}
          >
            {(["INR", "USD"] as const).map((ccy) => {
              const active = currency === ccy;
              return (
                <button
                  key={ccy}
                  onClick={() => setCurrency(ccy)}
                  className={`rounded px-2 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? ccy === "INR"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-sky-500/20 text-sky-300"
                      : "text-zinc-500 hover:text-zinc-200"
                  }`}
                >
                  {ccy === "INR" ? "₹ INR" : "$ USD"}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Nav */}
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-borderSubtle px-3 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium ${
                active ? "bg-elevated text-zinc-100" : "text-zinc-400"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
