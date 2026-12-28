"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { CurrencyLens } from "@/lib/types";

interface CurrencyContextValue {
  currency: CurrencyLens;
  setCurrency: (ccy: CurrencyLens) => void;
  toggleCurrency: () => void;
}

const CurrencyLensContext = createContext<CurrencyContextValue>({
  currency: "USD",
  setCurrency: () => {},
  toggleCurrency: () => {},
});

const STORAGE_KEY = "dalalwall.currency_lens";

export function CurrencyLensProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyLens>("USD");

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("ccy")?.toUpperCase();
      if (q === "INR" || q === "USD") {
        setCurrencyState(q);
        return;
      }
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "INR" || saved === "USD") {
        setCurrencyState(saved);
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, []);

  const setCurrency = (ccy: CurrencyLens) => {
    setCurrencyState(ccy);
    try {
      window.localStorage.setItem(STORAGE_KEY, ccy);
      const url = new URL(window.location.href);
      url.searchParams.set("ccy", ccy);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore
    }
  };

  const toggleCurrency = () => setCurrency(currency === "USD" ? "INR" : "USD");

  return (
    <CurrencyLensContext.Provider value={{ currency, setCurrency, toggleCurrency }}>
      {children}
    </CurrencyLensContext.Provider>
  );
}

export function useCurrencyLens() {
  return useContext(CurrencyLensContext);
}
