# DalalWall — The India ↔ US Stock Market Bridge

[![Live Demo](https://img.shields.io/badge/Live_Demo-dalalwall.vercel.app-0ea5e9?style=flat-square&logo=vercel)](https://dalalwall.vercel.app)
[![Daily ETL](https://github.com/Urvil1/dalalwall/actions/workflows/etl_cron.yml/badge.svg)](https://github.com/Urvil1/dalalwall/actions/workflows/etl_cron.yml)

> Track, compare, and screen **NSE** and **US** stocks side by side — normalized to **INR** or **USD** — and see how overnight Wall Street moves ripple into Dalal Street.

*Portfolio & educational project. Uses delayed/end-of-day market data; not investment advice.*

---

## Why This Exists (The Unique Key)
Most retail stock trackers split markets into silos: Indian tools ignore US peers, and US screeners treat India as an afterthought in a separate currency. **DalalWall** bridges both markets with three core features:

1. **"While India Slept" Overnight Ripple Brief** — Pairs each Indian stock with the *latest strictly prior* US trading session (holiday-aware) and ranks potential morning read-across using measured **lag-1 beta & correlation**.
2. **Global Currency Lens (`INR ↔ USD`)** — One-click conversion across every price, return, market cap, and comparison chart using `USD/INR`, eliminating apples-to-oranges comparisons.
3. **Cross-Border Twin Graph & Divergence Finder** — Curated, explainable peer/supplier/customer/macro links (`ACN ↔ INFY.NS`, `JPM ↔ HDFCBANK.NS`, `XOM ↔ RELIANCE.NS`, `TSLA ↔ TATAMOTORS.NS`) with **20D FX-adjusted spread z-scores** to flag statistical disconnects (`|z| >= 1.8`).

---

## Architecture

```mermaid
flowchart LR
    A["Market Data Provider<br/>(Pluggable Adapter)"] --> B["Python ETL Pipeline<br/>pipeline/run_etl.py"]
    C["Curated Seed Universe<br/>data/pairs.json"] --> B
    B --> D["Analytics Engine<br/>FX Norm · Lag-1 Beta · Divergence Z"]
    D --> E["PostgreSQL<br/>(Supabase / Neon)"]
    D --> F["JSON Snapshot<br/>data/out/latest_snapshot.json"]
    E --> G["Next.js Web App<br/>(Planned Frontend)"]
    H["GitHub Actions Cron<br/>04:00 & 16:30 IST"] --> B
```

---

## Project Structure

```text
dalalwall/
├── data/
│   └── pairs.json                  # 84 symbols (NSE, US, indices, macro) + 51 curated links
├── db/
│   └── schema.sql                  # PostgreSQL schema (symbols, links, bars, fx, metrics, briefs)
├── pipeline/
│   ├── analytics.py                # Pure-stdlib FX, correlation, holiday-aligned lag-1, z-score math
│   ├── fetcher.py                  # Pluggable MarketDataProvider + YFinanceProvider adapter
│   ├── run_etl.py                  # ETL orchestrator -> JSON snapshot + optional Postgres upsert
│   └── requirements.txt            # Python deps for live data fetch & Postgres
├── tests/
│   └── test_analytics.py           # Unit tests for math & seed universe integrity
├── docs/
│   └── UI_WIREFRAME.md             # Route wireframes, design tokens & component blueprint
├── .github/workflows/
│   └── etl_cron.yml                # Dual-timezone automated cron (US close & NSE close)
├── .env.example
└── .gitignore
```

---

## Quickstart

### 1. Run the unit tests (zero external dependencies)
```bash
python -m unittest discover -s tests -v
```

### 2. Set up the database (PostgreSQL / Supabase / Neon)
```bash
psql "$DATABASE_URL" -f db/schema.sql
```

### 3. Run the live ETL pipeline
```bash
pip install -r pipeline/requirements.txt

# Dry run (writes data/out/latest_snapshot.json only)
python -m pipeline.run_etl --mode US_TO_IN --period 2y --dry-run-db

# Full run (also upserts into Postgres when DATABASE_URL is set)
export DATABASE_URL="postgresql://..."
python -m pipeline.run_etl --mode US_TO_IN --period 2y
```

### 4. Swapping Data Providers
`pipeline/fetcher.py` isolates data fetching behind the `MarketDataProvider` protocol. To move from `yfinance` (free EOD educational demo) to a licensed API (Twelve Data, Finnhub, Polygon, Kite Connect, TrueData), implement `fetch_daily_bars()` and `fetch_fundamentals()` without touching `analytics.py` or `run_etl.py`.

---

## Roadmap
- [x] **Sprint 1:** Curated India ↔ US seed universe (`data/pairs.json`), Postgres schema (`db/schema.sql`), pure-Python FX + holiday-aligned lag-1 + divergence analytics engine, unit tests, and UI wireframe (`docs/UI_WIREFRAME.md`)
- [x] **Sprint 2:** Next.js App Router frontend (`/`, `/screener`, `/pairs`, `/stock/[symbol]`, `/compare`, `/about`) + global `₹ INR ↔ $ USD` Currency Lens + deterministic demo snapshot generator
- [x] **Sprint 3:** ETL web-snapshot bridge (`run_etl.py` → `web/src/data/snapshot.json`), persistent Watchlist (`localStorage`), URL-synced Screener filters, 20D trend sparklines, and interactive Correlation vs. Divergence scatter map on `/pairs`
- [x] **Sprint 4:** `web/vercel.json` security headers, dynamic Open Graph card, SVG favicon, `sitemap.xml`, `robots.txt`, per-stock SEO metadata, branded 404/error/loading states, optional auto-commit cron, and [Deploy Guide](docs/DEPLOY_GUIDE.md)
- [x] **v2 Bonus:** **India ADR Arbitrage Tracker** (`/adr` — `INFY`, `HDB`, `IBN`, `WIT`, `RDY`) with exact NYSE↔NSE share ratios, FX-adjusted premium/discount %, 60D spread chart, and live ETL wiring (`data/adrs.json`)
- [ ] Push to GitHub, connect Vercel, and set `AUTO_COMMIT_SNAPSHOT=true` to switch on daily live EOD refreshes

---

## Deployment
See [docs/DEPLOY_GUIDE.md](docs/DEPLOY_GUIDE.md) for the **₹0 / $0** Vercel + GitHub Actions deployment checklist (and optional Supabase/Neon PostgreSQL setup).

---

## Disclaimer
All data, correlations, and divergence metrics in this repository are for educational, analytical, and portfolio-demonstration purposes only. Historical correlation and lag-1 beta do not predict future returns. Nothing here constitutes financial or investment advice.
