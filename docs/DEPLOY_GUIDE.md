# DalalWall — Zero-Cost Deployment Guide

Deploy DalalWall publicly for **₹0 / $0 per month** using Vercel + GitHub Actions (with optional PostgreSQL on Supabase or Neon).

---

## Option A: Static Snapshot Mode (Fastest — Zero Database Needed)

### 1. Push to GitHub
```bash
cd dalalwall
git init
git add .
git commit -m "feat: initial DalalWall release"
git remote add origin https://github.com/<your-username>/dalalwall.git
git push -u origin main
```

### 2. Deploy Frontend on Vercel
1. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
2. Set **Root Directory** to `web` (picks up `web/vercel.json` security headers automatically).
3. Add environment variable:
   - `NEXT_PUBLIC_SITE_URL` = `https://<your-project>.vercel.app`
4. Click **Deploy**.

### 3. Enable Twice-Daily Auto-Refreshing Data (GitHub Actions)
In your GitHub repo → **Settings → Secrets and variables → Actions → Variables**:
- Create variable **`AUTO_COMMIT_SNAPSHOT`** = `true`

`.github/workflows/etl_cron.yml` now runs at:
- **04:00 AM IST** (`22:30 UTC`) — after US close (`US_TO_IN` brief)
- **04:30 PM IST** (`11:00 UTC`) — after NSE close (`IN_TO_US` refresh)

Each run executes unit tests, downloads live EOD NSE/US/FX bars via `yfinance`, recomputes all correlations/lag-1 betas/divergences, updates `web/src/data/snapshot.json`, and commits it — triggering an automatic Vercel rebuild.

*(You can also trigger a manual run anytime under **Actions → DalalWall Daily Cross-Market ETL → Run workflow**.)*

---

## Option B: Full PostgreSQL Mode (Optional History & Multi-Year Queries)
1. Create a free Postgres project on [Supabase](https://supabase.com) or [Neon](https://neon.tech).
2. Run the schema once:
   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```
3. Add **`DATABASE_URL`** as a GitHub Actions Secret (**Settings → Secrets and variables → Actions → Secrets**).
4. The exact same cron workflow automatically upserts `symbols`, `symbol_links`, `daily_bars`, `fx_rates`, `fundamentals_snapshot`, `pair_metrics`, and `daily_briefs`.

---

## Pre-Launch Portfolio Checklist
- [ ] Trigger `workflow_dispatch` once so live EOD data replaces the sample snapshot (`is_demo: false`).
- [ ] Verify `https://<your-domain>/opengraph-image` renders cleanly when shared on LinkedIn/X.
- [ ] Verify `https://<your-domain>/sitemap.xml` and `/robots.txt` return HTTP 200.
- [ ] Record a 30-second GIF showing: Currency Lens toggle (`INR ↔ USD`), *While India Slept* ripple cards, Screener filtering, and `/pairs` scatter map click-through → drop it into `README.md`.
