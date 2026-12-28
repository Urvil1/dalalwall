export type CurrencyLens = "INR" | "USD";

export interface SymbolRecord {
  ticker: string;
  exchange: "NSE" | "BSE" | "NASDAQ" | "NYSE" | "INDEX" | "FX";
  name: string;
  country: "IN" | "US" | "GLOBAL";
  sector: string;
  industry?: string;
  currency: "INR" | "USD";
  is_benchmark: boolean;
  last_price_local: number;
  last_date: string;
  ret_1d_local: number;
  ret_20d_local: number;
  ret_60d_local: number;
  ret_120d_local: number;
  high_period_local: number;
  low_period_local: number;
  market_cap_usd_b: number | null;
  pe_ratio: number | null;
  pb_ratio: number | null;
  roe: number | null;
  rev_growth_yoy: number | null;
  profit_margin: number | null;
  history: [string, number][];
}

export interface SymbolLink {
  source: string;
  target: string;
  relationship: "peer" | "supplier" | "customer" | "macro_driver";
  weight: number;
  rationale: string;
}

export interface PairMetric {
  source: string;
  target: string;
  relationship: "peer" | "supplier" | "customer" | "macro_driver";
  as_of_date: string;
  sample_days: number;
  corr_90d: number | null;
  lag1_corr_90d: number | null;
  lag1_beta_90d: number | null;
  ret_source_1d_usd: number | null;
  ret_target_1d_usd: number | null;
  ret_source_20d_usd: number | null;
  ret_target_20d_usd: number | null;
  ret_spread_20d_usd: number | null;
  divergence_z_20d: number | null;
}

export interface RippleItem {
  us_ticker: string;
  us_name: string;
  in_ticker: string;
  in_name: string;
  sector: string;
  relationship: string;
  us_1d_pct: number;
  lag1_corr_90d: number | null;
  lag1_beta_90d: number | null;
  implied_in_move_pct: number;
  divergence_z_20d: number | null;
  signal_strength: number;
}

export interface AdrSpread {
  adr_ticker: string;
  nse_ticker: string;
  name: string;
  sector: string;
  exchange: string;
  nse_shares_per_adr: number;
  as_of_date: string;
  adr_price_usd: number;
  nse_price_inr: number;
  fx_usdinr: number;
  implied_inr_per_share: number;
  premium_pct: number;
  avg_premium_20d_pct: number;
  min_premium_60d_pct: number;
  max_premium_60d_pct: number;
  spread_history: [string, number][];
}

export interface BridgeSnapshot {
  meta: {
    is_demo: boolean;
    mode: "US_TO_IN" | "IN_TO_US";
    as_of_date: string;
    synced_at_utc: string;
    symbol_count: number;
    link_count: number;
    metric_count: number;
    latest_usdinr: number;
    usdinr_1d_pct: number;
  };
  fx_history: [string, number][];
  symbols: SymbolRecord[];
  links: SymbolLink[];
  pair_metrics: PairMetric[];
  brief: {
    top_ripples: RippleItem[];
    notable_divergences: PairMetric[];
  };
  adr_spreads?: AdrSpread[];
}
