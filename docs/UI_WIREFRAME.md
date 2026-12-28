# DalalWall — UI Wireframe & Component Blueprint

## Design Principles
- **Theme:** Clean dark-first financial terminal with optional light mode (`zinc-950` canvas, `zinc-900` elevated cards, crisp `1px` borders, `tabular-nums` on every price/ratio).
- **Color Semantics:**
  - Positive / Outperform: Emerald (`#10b981`)
  - Negative / Underperform: Rose (`#f43f5e`)
  - India / NSE badge accent: Saffron/Amber (`#f59e0b`)
  - US / NYSE·NASDAQ badge accent: Sky/Blue (`#38bdf8`)
  - Divergence alert (`|z| >= 1.8`): Violet (`#a78bfa`)
- **Persistent Global State:** `CurrencyLensProvider` (`INR` | `USD`) synced to URL query param (`?ccy=USD`) and `localStorage`, backed by `latest_usdinr` so **every** price, market cap, return, and chart converts instantaneously with zero flicker.

---

## Global Shell (Header + Ticker Strip)

```text
+---------------------------------------------------------------------------------+
| [DW] DalalWall   Home  Screener  Pairs  Compare  About    [Q Search ticker...]  |
|                                               [ INR | USD ]   [● Synced 16:32]  |
+---------------------------------------------------------------------------------+
| NSE: ● Closed (IST 14:35)  |  US: ● Closed (EST 04:05)  |  USD/INR: 85.xx (+%)  |
| NIFTY 50  +0.x%  |  SENSEX  +0.x%  |  S&P 500  +0.x%  |  NASDAQ  +0.x%  | VIX   |
+---------------------------------------------------------------------------------+
```

Components:
- `<Navbar />` — route links, global `<CommandSearch />` (`Ctrl+K` / `Cmd+K` autocomplete across NSE + US).
- `<CurrencyLensToggle />` — segmented toggle (`INR` | `USD`) with tooltip showing current FX rate date.
- `<SessionClockStrip />` — live IST/EST market status via `Intl.DateTimeFormat` + key benchmark strip.
- `<FreshnessBadge />` — reads `daily_briefs.synced_at` so stale data is never silent.

---

## Route 1: `/` — Bridge Dashboard ("While India Slept")

```text
+---------------------------------------------------------------------------------+
|  While India Slept: US Close -> NSE Watchlist                    [Refreshed ..] |
|  Macro Tone:  S&P +1.1%  ·  Nasdaq +1.7%  ·  US 10Y -5bp  ·  Brent -0.8%        |
+---------------------------------------------------------------------------------+
|  [Ripple Card 1]           [Ripple Card 2]           [Ripple Card 3]            |
|  ACN  +3.4%  ──►  INFY.NS  CTSH +2.8%  ──► WIPRO.NS  EPAM +4.1% ──► PERSISTENT  |
|  Implied IN: +1.9%         Implied IN: +1.4%         Implied IN: +2.1%          |
|  Lag-1 β: 0.56 · r: 0.62   Lag-1 β: 0.50 · r: 0.58   Lag-1 β: 0.51 · r: 0.54    |
|  [Compare Pair →]          [Compare Pair →]          [Compare Pair →]           |
+---------------------------------------------------------------------------------+
|  Notable Cross-Border Divergences (|z| >= 1.8)      |  Sector Heat Map (FX-Adj) |
|  +-----------------------------------------------+  |  IT      US +6% | IN +1%  |
|  | Pair              20D Spread   Z-Score  Chart |  |  Banks   US +3% | IN +4%  |
|  | AA  → HINDALCO    -8.4%        -2.3σ    ▁▂▃▅  |  |  Pharma  US +9% | IN +2%  |
|  | LLY → SUNPHARMA   +7.1%        +1.9σ    ▅▃▂▁  |  |  Energy  US +2% | IN +5%  |
|  +-----------------------------------------------+  |  Auto    US -4% | IN +3%  |
+---------------------------------------------------------------------------------+
```

Components: `<MacroBanner />`, `<RippleCardGrid />`, `<DivergenceTable />`, `<SectorMirrorChart />`.

---

## Route 2: `/screener` — Unified NSE + US Screener

```text
+---------------------------------------------------------------------------------+
|  Presets: [All] [High-Corr Laggards] [India Cheap vs US] [FX Winners] [Reset]   |
+---------------------------------------------------------------------------------+
|  FILTERS (URL-synced)  |  84 symbols matched  ·  Units: USD        [Export CSV] |
|  Market:  [Both|IN|US] |  Ticker      Mkt  Sector  MCap($)  P/E   ROE  20D%  Z  |
|  Sector:  [All v]      |  ----------------------------------------------------- |
|  MCap:    [slider]     |  INFY.NS     IN   IT      $82.1B   26.4  31%  +2.1 -1.9|
|  P/E:     [min - max]  |  ACN         US   IT      $214.0B  29.1  34%  +8.4 +1.9|
|  ROE:     [min]        |  HDFCBANK.NS IN   Bank    $165.4B  18.2  17%  +1.4 -0.6|
|  |Div Z|: [>= 0 .. 3]  |  JPM         US   Bank    $648.0B  13.1  16%  +4.8 +0.6|
+---------------------------------------------------------------------------------+
```

Components: `<PresetChips />`, `<FilterSidebar />`, `<UnifiedDataTable />` (TanStack Table, virtualizable when expanding beyond 200 symbols), `<ExportCsvButton />`.

---

## Route 3: `/pairs` — Twin Explorer

- Sector filter tabs (`All`, `IT`, `Financials`, `Healthcare`, `Energy`, `Auto & EV`, `FMCG`, `Materials`).
- Grid of twin pair cards showing relationship pill (`peer` / `supplier` / `customer` / `macro_driver`), rationale sentence, 90D correlation bar, lag-1 beta meter, 20D spread sparkline, and divergence badge.

---

## Route 4: `/stock/[symbol]` — Stock Detail + Twin Panel

```text
+---------------------------------------------------------------------------------+
|  Infosys  (INFY.NS · NSE · Information Technology)     ₹1,xxx.xx  /  $xx.xx     |
|  Currency Lens: [ INR | USD ]                          +1.4% (1D)  +6.2% (1M)   |
+---------------------------------------------------------------------------------+
|  [Candle Chart | Twin Overlay (Base 100)]     Range: [1M][3M][6M][1Y][3Y]       |
|  ┌───────────────────────────────────────────────────────────────────────────┐  |
|  │   TradingView Lightweight Charts (overlays ACN / CTSH normalized to 100)  │  |
|  └───────────────────────────────────────────────────────────────────────────┘  |
+---------------------------------------------------------------------------------+
|  Mapped Global Twins                    |  Valuation vs. Twin Median            |
|  • ACN   (Peer)     r=0.64  β=0.56      |  P/E:  26.4  vs  28.2  (-6% discount) |
|  • CTSH  (Peer)     r=0.61  β=0.52      |  ROE:  31%   vs  29%   (+2pp)         |
|  • USDINR (Macro)   r=0.42              |  RevG: +4%   vs  +6%   (-2pp)         |
+---------------------------------------------------------------------------------+
```

Components: `<StockHeader />`, `<DualOverlayChart />`, `<TwinLinksPanel />`, `<ValuationSpreadCard />`.

---

## Route 5: `/compare` — Cross-Border Comparator
- Pick 2–4 tickers across NSE or US (`TCS.NS`, `ACN`, `MSFT`).
- Single base-100 normalized line chart respecting the active Currency Lens (`INR` or `USD`).
- Side-by-side metrics table highlighting best/worst in each row (Market Cap, P/E, P/B, ROE, Rev Growth, Profit Margin, 1M/3M/1Y FX-adjusted return).

---

## Route 6: `/about` — Methodology & Disclaimer
- Plain-English explanation + formulas for FX normalization, holiday-aligned `lag-1` correlation/beta, and divergence z-score.
- Update cadence (04:00 AM IST & 04:30 PM IST).
- Clear educational / portfolio project disclaimer (*"Delayed/EOD data for informational and educational purposes only. Not investment advice."*).
