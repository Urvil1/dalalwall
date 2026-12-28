"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

interface WatchlistContextValue {
  tickers: string[];
  has: (ticker: string) => boolean;
  toggle: (ticker: string) => void;
}

const WatchlistContext = createContext<WatchlistContextValue>({
  tickers: [],
  has: () => false,
  toggle: () => {},
});

const STORAGE_KEY = "dalalwall.watchlist";

export function WatchlistProvider({ children }: { children: React.ReactNode }) {
  const [tickers, setTickers] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setTickers(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggle = (ticker: string) => {
    setTickers((prev) => {
      const next = prev.includes(ticker) ? prev.filter((t) => t !== ticker) : [...prev, ticker];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const has = (ticker: string) => tickers.includes(ticker);

  return (
    <WatchlistContext.Provider value={{ tickers, has, toggle }}>
      {children}
    </WatchlistContext.Provider>
  );
}

export function useWatchlist() {
  return useContext(WatchlistContext);
}
