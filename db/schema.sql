-- DalalWall: India <-> US Cross-Market Bridge Schema (PostgreSQL 15+)
-- Compatible with Supabase / Neon free tier.

CREATE TABLE IF NOT EXISTS symbols (
    id              SERIAL PRIMARY KEY,
    ticker          TEXT NOT NULL UNIQUE,
    exchange        TEXT NOT NULL CHECK (exchange IN ('NSE', 'BSE', 'NASDAQ', 'NYSE', 'INDEX', 'FX')),
    name            TEXT NOT NULL,
    country         TEXT NOT NULL CHECK (country IN ('IN', 'US', 'GLOBAL')),
    sector          TEXT NOT NULL,
    industry        TEXT,
    currency        TEXT NOT NULL CHECK (currency IN ('INR', 'USD')),
    is_benchmark    BOOLEAN NOT NULL DEFAULT FALSE,
    logo_url        TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_symbols_country_sector ON symbols (country, sector);
CREATE INDEX IF NOT EXISTS idx_symbols_exchange ON symbols (exchange);

CREATE TABLE IF NOT EXISTS symbol_links (
    id              SERIAL PRIMARY KEY,
    source_id       INTEGER NOT NULL REFERENCES symbols(id) ON DELETE CASCADE,
    target_id       INTEGER NOT NULL REFERENCES symbols(id) ON DELETE CASCADE,
    relationship    TEXT NOT NULL CHECK (relationship IN ('peer', 'supplier', 'customer', 'macro_driver')),
    weight          NUMERIC(4, 3) NOT NULL DEFAULT 0.500 CHECK (weight >= 0 AND weight <= 1),
    rationale       TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (source_id, target_id, relationship),
    CHECK (source_id <> target_id)
);

CREATE INDEX IF NOT EXISTS idx_links_source ON symbol_links (source_id);
CREATE INDEX IF NOT EXISTS idx_links_target ON symbol_links (target_id);

CREATE TABLE IF NOT EXISTS daily_bars (
    symbol_id       INTEGER NOT NULL REFERENCES symbols(id) ON DELETE CASCADE,
    trade_date      DATE NOT NULL,
    open            NUMERIC(18, 6),
    high            NUMERIC(18, 6),
    low             NUMERIC(18, 6),
    close           NUMERIC(18, 6) NOT NULL,
    adj_close       NUMERIC(18, 6) NOT NULL,
    volume          BIGINT,
    PRIMARY KEY (symbol_id, trade_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_bars_date ON daily_bars (trade_date DESC);

CREATE TABLE IF NOT EXISTS fx_rates (
    pair            TEXT NOT NULL CHECK (pair IN ('USDINR')),
    trade_date      DATE NOT NULL,
    close           NUMERIC(12, 6) NOT NULL CHECK (close > 0),
    PRIMARY KEY (pair, trade_date)
);

CREATE TABLE IF NOT EXISTS fundamentals_snapshot (
    symbol_id           INTEGER NOT NULL REFERENCES symbols(id) ON DELETE CASCADE,
    as_of_date          DATE NOT NULL,
    market_cap_local    NUMERIC(24, 2),
    pe_ratio            NUMERIC(12, 4),
    pb_ratio            NUMERIC(12, 4),
    roe                 NUMERIC(10, 4),
    rev_growth_yoy      NUMERIC(10, 4),
    profit_margin       NUMERIC(10, 4),
    div_yield           NUMERIC(10, 4),
    beta                NUMERIC(8, 4),
    high_52w            NUMERIC(18, 6),
    low_52w             NUMERIC(18, 6),
    PRIMARY KEY (symbol_id, as_of_date)
);

-- Precomputed cross-border statistics powering "While India Slept", /pairs, and /screener
CREATE TABLE IF NOT EXISTS pair_metrics (
    link_id                 INTEGER NOT NULL REFERENCES symbol_links(id) ON DELETE CASCADE,
    as_of_date              DATE NOT NULL,
    sample_days             INTEGER NOT NULL,
    corr_90d                NUMERIC(8, 5),   -- contemporaneous FX-adjusted log-return correlation
    lag1_corr_90d           NUMERIC(8, 5),   -- US(t-1) -> IN(t) holiday-aligned correlation
    lag1_beta_90d           NUMERIC(8, 5),   -- expected IN(t) % move per 1% US(t-1) move
    ret_source_1d_usd       NUMERIC(10, 6),
    ret_target_1d_usd       NUMERIC(10, 6),
    ret_source_20d_usd      NUMERIC(10, 6),
    ret_target_20d_usd      NUMERIC(10, 6),
    ret_spread_20d_usd      NUMERIC(10, 6),  -- target_20d_usd - source_20d_usd
    divergence_z_20d        NUMERIC(8, 4),   -- standardized 20D spread vs 180D history
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (link_id, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_pair_metrics_date_div ON pair_metrics (as_of_date DESC, ABS(divergence_z_20d) DESC);

-- Daily generated bridge summary cards & freshness beacon
CREATE TABLE IF NOT EXISTS daily_briefs (
    brief_date      DATE NOT NULL,
    market_side     TEXT NOT NULL CHECK (market_side IN ('US_TO_IN', 'IN_TO_US')),
    summary_json    JSONB NOT NULL,
    synced_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (brief_date, market_side)
);
