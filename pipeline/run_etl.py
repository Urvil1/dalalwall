"""DalalWall ETL runner.

Loads `data/pairs.json`, fetches EOD bars + FX + fundamentals, computes all
cross-border pair metrics & the "While India Slept" brief, and writes:
1. `data/out/latest_snapshot.json` (audit/CI artifact)
2. `web/src/data/snapshot.json` (frontend-compatible live snapshot when `--write-web-snapshot` is enabled)
3. PostgreSQL tables (when `DATABASE_URL` is set and `--dry-run-db` is not passed)

Usage:
    python -m pipeline.run_etl --mode US_TO_IN --period 2y --dry-run-db
    python -m pipeline.run_etl --mode IN_TO_US --period 2y --skip-fundamentals
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional

from pipeline.analytics import (
    PairMetrics,
    build_while_india_slept_brief,
    compute_adr_spreads,
    compute_pair_metrics,
    normalize_series_to_usd,
)
from pipeline.fetcher import DailyBar, FundamentalSnapshot, YFinanceProvider

ROOT = Path(__file__).resolve().parent.parent
PAIRS_PATH = ROOT / "data" / "pairs.json"
ADRS_PATH = ROOT / "data" / "adrs.json"
OUT_PATH = ROOT / "data" / "out" / "latest_snapshot.json"
WEB_SNAPSHOT_PATH = ROOT / "web" / "src" / "data" / "snapshot.json"


def load_universe(path: Path = PAIRS_PATH) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def load_adrs(path: Path = ADRS_PATH) -> List[Dict[str, Any]]:
    if not path.exists():
        return []
    with path.open("r", encoding="utf-8") as f:
        return list(json.load(f).get("adrs", []))


def _pct_change(bars: List[DailyBar], offset: int) -> float:
    if len(bars) <= offset:
        return 0.0
    latest = bars[-1].adj_close
    base = bars[-1 - offset].adj_close
    if base <= 0:
        return 0.0
    return (latest / base) - 1.0


def build_web_snapshot(
    universe: Mapping[str, Any],
    bars_by_ticker: Mapping[str, List[DailyBar]],
    fx_bars: List[DailyBar],
    fundamentals: Mapping[str, FundamentalSnapshot],
    metrics: List[PairMetrics],
    brief: Mapping[str, Any],
    mode: str,
    as_of_date: str,
    history_days: int = 120,
    is_demo: bool = False,
    adr_spreads: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Build the exact JSON schema consumed by `web/src/lib/data.ts`."""
    fx_sorted = sorted([b for b in fx_bars if b.close > 0], key=lambda b: b.trade_date)
    fx_latest = fx_sorted[-1].close
    fx_prev = fx_sorted[-2].close if len(fx_sorted) >= 2 else fx_latest
    fx_hist_slice = fx_sorted[-history_days:]

    symbol_records: List[Dict[str, Any]] = []
    skipped_tickers: List[str] = []

    for sym in universe["symbols"]:
        ticker = sym["ticker"]
        bars = sorted([b for b in bars_by_ticker.get(ticker, []) if b.adj_close > 0], key=lambda b: b.trade_date)
        if not bars:
            skipped_tickers.append(ticker)
            continue

        snap = fundamentals.get(ticker)
        latest = bars[-1]
        is_bench = bool(sym.get("is_benchmark", False))
        # Convert market cap from local currency to USD billions for cross-market sorting
        mcap_usd_b: Optional[float] = None
        if not is_bench and snap and snap.market_cap_local is not None:
            if sym["currency"] == "USD":
                mcap_usd_b = round(snap.market_cap_local / 1e9, 2)
            else:
                mcap_usd_b = round((snap.market_cap_local / fx_latest) / 1e9, 2)

        vals = [b.adj_close for b in bars[-252:]]
        hist_slice = bars[-history_days:]

        symbol_records.append({
            **sym,
            "last_price_local": round(latest.adj_close, 2),
            "last_date": latest.trade_date,
            "ret_1d_local": round(_pct_change(bars, 1), 6),
            "ret_20d_local": round(_pct_change(bars, 20), 6),
            "ret_60d_local": round(_pct_change(bars, 60), 6),
            "ret_120d_local": round(_pct_change(bars, 120), 6),
            "high_period_local": round(max(vals), 2),
            "low_period_local": round(min(vals), 2),
            "market_cap_usd_b": mcap_usd_b,
            "pe_ratio": round(snap.pe_ratio, 2) if snap and snap.pe_ratio is not None else None,
            "pb_ratio": round(snap.pb_ratio, 2) if snap and snap.pb_ratio is not None else None,
            "roe": round(snap.roe, 4) if snap and snap.roe is not None else None,
            "rev_growth_yoy": round(snap.rev_growth_yoy, 4) if snap and snap.rev_growth_yoy is not None else None,
            "profit_margin": round(snap.profit_margin, 4) if snap and snap.profit_margin is not None else None,
            "history": [[b.trade_date, round(b.adj_close, 2)] for b in hist_slice],
        })

    available_tickers = {s["ticker"] for s in symbol_records}
    active_links = [
        lnk for lnk in universe["links"]
        if lnk["source"] in available_tickers and lnk["target"] in available_tickers
    ]

    return {
        "meta": {
            "is_demo": is_demo,
            "mode": mode,
            "as_of_date": as_of_date,
            "synced_at_utc": datetime.now(timezone.utc).isoformat(),
            "symbol_count": len(symbol_records),
            "link_count": len(active_links),
            "metric_count": len(metrics),
            "skipped_tickers": skipped_tickers,
            "latest_usdinr": round(fx_latest, 4),
            "usdinr_1d_pct": round(((fx_latest / fx_prev) - 1.0) * 100.0, 2) if fx_prev > 0 else 0.0,
        },
        "fx_history": [[b.trade_date, round(b.close, 4)] for b in fx_hist_slice],
        "symbols": symbol_records,
        "links": active_links,
        "pair_metrics": [m.to_dict() for m in metrics],
        "brief": dict(brief),
        "adr_spreads": adr_spreads or [],
    }


def persist_to_postgres(
    database_url: str,
    universe: Dict[str, Any],
    bars_by_ticker: Dict[str, List[DailyBar]],
    fundamentals: Dict[str, FundamentalSnapshot],
    metrics: List[PairMetrics],
    brief: Dict[str, Any],
    mode: str,
    as_of_date: str,
) -> None:
    try:
        import psycopg  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "psycopg is not installed. Run `pip install -r pipeline/requirements.txt`."
        ) from exc

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            for sym in universe["symbols"]:
                cur.execute(
                    """
                    INSERT INTO symbols (ticker, exchange, name, country, sector, industry, currency, is_benchmark)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (ticker) DO UPDATE SET
                        exchange = EXCLUDED.exchange,
                        name = EXCLUDED.name,
                        country = EXCLUDED.country,
                        sector = EXCLUDED.sector,
                        industry = EXCLUDED.industry,
                        currency = EXCLUDED.currency,
                        is_benchmark = EXCLUDED.is_benchmark
                    """,
                    (
                        sym["ticker"],
                        sym["exchange"],
                        sym["name"],
                        sym["country"],
                        sym["sector"],
                        sym.get("industry"),
                        sym["currency"],
                        bool(sym.get("is_benchmark", False)),
                    ),
                )

            cur.execute("SELECT ticker, id FROM symbols")
            sym_ids: Dict[str, int] = dict(cur.fetchall())

            link_ids: Dict[tuple[str, str, str], int] = {}
            for link in universe["links"]:
                src_id = sym_ids.get(link["source"])
                tgt_id = sym_ids.get(link["target"])
                if not src_id or not tgt_id:
                    continue
                cur.execute(
                    """
                    INSERT INTO symbol_links (source_id, target_id, relationship, weight, rationale)
                    VALUES (%s, %s, %s, %s, %s)
                    ON CONFLICT (source_id, target_id, relationship) DO UPDATE SET
                        weight = EXCLUDED.weight,
                        rationale = EXCLUDED.rationale
                    RETURNING id
                    """,
                    (src_id, tgt_id, link["relationship"], link["weight"], link["rationale"]),
                )
                row = cur.fetchone()
                if row:
                    link_ids[(link["source"], link["target"], link["relationship"])] = int(row[0])

            for ticker, bars in bars_by_ticker.items():
                sid = sym_ids.get(ticker)
                if not sid:
                    continue
                if ticker == "USDINR=X":
                    cur.executemany(
                        """
                        INSERT INTO fx_rates (pair, trade_date, close)
                        VALUES ('USDINR', %s, %s)
                        ON CONFLICT (pair, trade_date) DO UPDATE SET close = EXCLUDED.close
                        """,
                        [(b.trade_date, b.close) for b in bars if b.close > 0],
                    )
                cur.executemany(
                    """
                    INSERT INTO daily_bars (symbol_id, trade_date, open, high, low, close, adj_close, volume)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (symbol_id, trade_date) DO UPDATE SET
                        open = EXCLUDED.open,
                        high = EXCLUDED.high,
                        low = EXCLUDED.low,
                        close = EXCLUDED.close,
                        adj_close = EXCLUDED.adj_close,
                        volume = EXCLUDED.volume
                    """,
                    [
                        (sid, b.trade_date, b.open, b.high, b.low, b.close, b.adj_close, b.volume)
                        for b in bars
                    ],
                )

            for ticker, snap in fundamentals.items():
                sid = sym_ids.get(ticker)
                if not sid:
                    continue
                cur.execute(
                    """
                    INSERT INTO fundamentals_snapshot (
                        symbol_id, as_of_date, market_cap_local, pe_ratio, pb_ratio, roe,
                        rev_growth_yoy, profit_margin, div_yield, beta, high_52w, low_52w
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (symbol_id, as_of_date) DO UPDATE SET
                        market_cap_local = EXCLUDED.market_cap_local,
                        pe_ratio = EXCLUDED.pe_ratio,
                        pb_ratio = EXCLUDED.pb_ratio,
                        roe = EXCLUDED.roe,
                        rev_growth_yoy = EXCLUDED.rev_growth_yoy,
                        profit_margin = EXCLUDED.profit_margin,
                        div_yield = EXCLUDED.div_yield,
                        beta = EXCLUDED.beta,
                        high_52w = EXCLUDED.high_52w,
                        low_52w = EXCLUDED.low_52w
                    """,
                    (
                        sid,
                        as_of_date,
                        snap.market_cap_local,
                        snap.pe_ratio,
                        snap.pb_ratio,
                        snap.roe,
                        snap.rev_growth_yoy,
                        snap.profit_margin,
                        snap.div_yield,
                        snap.beta,
                        snap.high_52w,
                        snap.low_52w,
                    ),
                )

            for m in metrics:
                lid = link_ids.get((m.source, m.target, m.relationship))
                if not lid:
                    continue
                cur.execute(
                    """
                    INSERT INTO pair_metrics (
                        link_id, as_of_date, sample_days, corr_90d, lag1_corr_90d, lag1_beta_90d,
                        ret_source_1d_usd, ret_target_1d_usd, ret_source_20d_usd,
                        ret_target_20d_usd, ret_spread_20d_usd, divergence_z_20d, updated_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
                    ON CONFLICT (link_id, as_of_date) DO UPDATE SET
                        sample_days = EXCLUDED.sample_days,
                        corr_90d = EXCLUDED.corr_90d,
                        lag1_corr_90d = EXCLUDED.lag1_corr_90d,
                        lag1_beta_90d = EXCLUDED.lag1_beta_90d,
                        ret_source_1d_usd = EXCLUDED.ret_source_1d_usd,
                        ret_target_1d_usd = EXCLUDED.ret_target_1d_usd,
                        ret_source_20d_usd = EXCLUDED.ret_source_20d_usd,
                        ret_target_20d_usd = EXCLUDED.ret_target_20d_usd,
                        ret_spread_20d_usd = EXCLUDED.ret_spread_20d_usd,
                        divergence_z_20d = EXCLUDED.divergence_z_20d,
                        updated_at = NOW()
                    """,
                    (
                        lid,
                        m.as_of_date,
                        m.sample_days,
                        m.corr_90d,
                        m.lag1_corr_90d,
                        m.lag1_beta_90d,
                        m.ret_source_1d_usd,
                        m.ret_target_1d_usd,
                        m.ret_source_20d_usd,
                        m.ret_target_20d_usd,
                        m.ret_spread_20d_usd,
                        m.divergence_z_20d,
                    ),
                )

            cur.execute(
                """
                INSERT INTO daily_briefs (brief_date, market_side, summary_json, synced_at)
                VALUES (%s, %s, %s::jsonb, NOW())
                ON CONFLICT (brief_date, market_side) DO UPDATE SET
                    summary_json = EXCLUDED.summary_json,
                    synced_at = NOW()
                """,
                (as_of_date, mode, json.dumps(brief)),
            )
        conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="Run DalalWall cross-market ETL pipeline.")
    parser.add_argument("--mode", choices=["US_TO_IN", "IN_TO_US"], default="US_TO_IN")
    parser.add_argument("--period", default="2y", help="Historical lookback period (e.g. 1y, 2y, 3y).")
    parser.add_argument("--skip-fundamentals", action="store_true")
    parser.add_argument("--dry-run-db", action="store_true", help="Write JSON snapshot only, ignore DATABASE_URL.")
    parser.add_argument("--no-web-snapshot", action="store_true", help="Skip updating web/src/data/snapshot.json.")
    args = parser.parse_args()

    universe = load_universe()
    adr_defs = load_adrs()
    symbols_by_ticker = {s["ticker"]: s for s in universe["symbols"]}
    adr_tickers = [a["adr_ticker"] for a in adr_defs if a["adr_ticker"] not in symbols_by_ticker]
    tickers = list(symbols_by_ticker.keys()) + adr_tickers

    provider = YFinanceProvider()
    print(f"[ETL] Fetching daily bars ({args.period}) for {len(tickers)} symbols (incl. {len(adr_tickers)} ADRs)...")
    bars_by_ticker = provider.fetch_daily_bars(tickers, period=args.period)

    fx_bars = bars_by_ticker.get("USDINR=X", [])
    fx_map = {b.trade_date: b.close for b in fx_bars if b.close > 0}
    if not fx_map:
        raise RuntimeError("Missing USDINR=X FX rates — cannot perform cross-market normalization.")

    usd_series: Dict[str, Dict[str, float]] = {}
    for ticker, bars in bars_by_ticker.items():
        if not bars or ticker not in symbols_by_ticker:
            continue
        raw = {b.trade_date: b.adj_close for b in bars if b.adj_close > 0}
        curr = symbols_by_ticker[ticker]["currency"]
        if ticker == "USDINR=X":
            usd_series[ticker] = raw
        else:
            usd_series[ticker] = normalize_series_to_usd(raw, curr, fx_map)

    adr_prices_usd = {
        a["adr_ticker"]: {b.trade_date: b.adj_close for b in bars_by_ticker.get(a["adr_ticker"], []) if b.adj_close > 0}
        for a in adr_defs
    }
    nse_prices_inr = {
        a["nse_ticker"]: {b.trade_date: b.adj_close for b in bars_by_ticker.get(a["nse_ticker"], []) if b.adj_close > 0}
        for a in adr_defs
    }
    adr_spreads = compute_adr_spreads(adr_defs, adr_prices_usd, nse_prices_inr, fx_map)

    fundamentals: Dict[str, FundamentalSnapshot] = {}
    if not args.skip_fundamentals:
        print("[ETL] Fetching fundamental snapshots...")
        fundamentals = provider.fetch_fundamentals(tickers)

    metrics: List[PairMetrics] = []
    for link in universe["links"]:
        src, tgt, rel = link["source"], link["target"], link["relationship"]
        if src not in usd_series or tgt not in usd_series:
            continue
        m = compute_pair_metrics(src, tgt, rel, usd_series[src], usd_series[tgt])
        if m is not None:
            metrics.append(m)

    brief = build_while_india_slept_brief(metrics, symbols_by_ticker, top_n=10)
    as_of_date = max(fx_map.keys())
    audit_snapshot = {
        "meta": {
            "is_demo": False,
            "mode": args.mode,
            "as_of_date": as_of_date,
            "synced_at_utc": datetime.now(timezone.utc).isoformat(),
            "symbol_count": len(tickers),
            "metric_count": len(metrics),
            "latest_usdinr": fx_map[as_of_date],
        },
        "brief": brief,
        "pair_metrics": [m.to_dict() for m in metrics],
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(audit_snapshot, f, indent=2)
    print(f"[ETL] Wrote audit snapshot -> {OUT_PATH} ({len(metrics)} pairs computed).")

    if not args.no_web_snapshot:
        web_payload = build_web_snapshot(
            universe=universe,
            bars_by_ticker=bars_by_ticker,
            fx_bars=fx_bars,
            fundamentals=fundamentals,
            metrics=metrics,
            brief=brief,
            mode=args.mode,
            as_of_date=as_of_date,
            adr_spreads=adr_spreads,
        )
        WEB_SNAPSHOT_PATH.parent.mkdir(parents=True, exist_ok=True)
        WEB_SNAPSHOT_PATH.write_text(json.dumps(web_payload, separators=(",", ":")), encoding="utf-8")
        skipped = web_payload["meta"]["skipped_tickers"]
        print(
            f"[ETL] Updated web snapshot -> {WEB_SNAPSHOT_PATH} "
            f"({web_payload['meta']['symbol_count']} symbols, {len(skipped)} skipped)."
        )

    db_url = os.getenv("DATABASE_URL")
    if db_url and not args.dry_run_db:
        print("[ETL] Upserting into PostgreSQL...")
        persist_to_postgres(db_url, universe, bars_by_ticker, fundamentals, metrics, brief, args.mode, as_of_date)
        print("[ETL] Postgres upsert complete.")
    else:
        print("[ETL] DATABASE_URL not set (or --dry-run-db passed); skipped DB upsert.")


if __name__ == "__main__":
    main()
