"""Generate a deterministic, clearly labeled sample snapshot for UI development.

Runs the real `pipeline.analytics` engine over synthetic, sector-correlated
price series for every symbol in `data/pairs.json` so the Next.js frontend can
display realistic charts, correlations, lag-1 betas, and divergences BEFORE
connecting live API credentials or Postgres.

Output: `web/src/data/snapshot.json` (flagged `meta.is_demo = true`).
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import json
import math
from pathlib import Path
import random
from typing import Dict, List

from pipeline.analytics import (
    PairMetrics,
    build_while_india_slept_brief,
    compute_adr_spreads,
    compute_pair_metrics,
    normalize_series_to_usd,
)

ROOT = Path(__file__).resolve().parent.parent
PAIRS_PATH = ROOT / "data" / "pairs.json"
ADRS_PATH = ROOT / "data" / "adrs.json"
OUT_PATH = ROOT / "web" / "src" / "data" / "snapshot.json"

BASE_PRICES: Dict[str, float] = {
    "^NSEI": 24850.0, "^NSEBANK": 53200.0, "^CNXIT": 41900.0, "^BSESN": 81650.0,
    "^INDIAVIX": 13.8, "^GSPC": 5980.0, "^IXIC": 19450.0, "^VIX": 15.2,
    "USDINR=X": 84.9, "^TNX": 4.25, "BZ=F": 74.5, "GC=F": 2680.0, "HG=F": 4.18,
    "TCS.NS": 4120.0, "INFY.NS": 1865.0, "HCLTECH.NS": 1790.0, "WIPRO.NS": 298.0,
    "TECHM.NS": 1680.0, "LTM.NS": 5940.0, "PERSISTENT.NS": 5720.0,
    "ACN": 356.0, "CTSH": 78.4, "IBM": 224.0, "EPAM": 238.0, "MSFT": 438.0,
    "NVDA": 139.0, "ORCL": 182.0, "CRM": 334.0,
    "HDFCBANK.NS": 1765.0, "ICICIBANK.NS": 1310.0, "SBIN.NS": 845.0, "KOTAKBANK.NS": 1810.0,
    "AXISBANK.NS": 1155.0, "BAJFINANCE.NS": 7180.0,
    "JPM": 242.0, "BAC": 45.6, "C": 71.2, "GS": 578.0, "COF": 181.0, "V": 312.0,
    "SUNPHARMA.NS": 1840.0, "DRREDDY.NS": 1295.0, "CIPLA.NS": 1510.0,
    "DIVISLAB.NS": 5890.0, "APOLLOHOSP.NS": 6980.0,
    "LLY": 815.0, "PFE": 26.4, "JNJ": 154.0, "VTRS": 12.1, "HCA": 328.0,
    "RELIANCE.NS": 1285.0, "ONGC.NS": 258.0, "BPCL.NS": 302.0, "NTPC.NS": 368.0,
    "XOM": 117.0, "CVX": 152.0, "COP": 106.0, "MPC": 149.0, "NEE": 74.5,
    "TMPV.NS": 420.0, "TMCV.NS": 390.0, "MARUTI.NS": 11420.0, "M&M.NS": 2980.0, "TITAN.NS": 3420.0,
    "TSLA": 392.0, "F": 10.6, "GM": 52.8, "DE": 438.0,
    "HINDUNILVR.NS": 2410.0, "ITC.NS": 476.0, "NESTLEIND.NS": 2255.0,
    "PG": 172.0, "KO": 63.4, "PM": 126.0, "NSRGY": 89.5,
    "TATASTEEL.NS": 148.0, "HINDALCO.NS": 642.0, "JSWSTEEL.NS": 962.0,
    "LT.NS": 3680.0, "BHARTIARTL.NS": 1615.0,
    "NUE": 142.0, "FCX": 43.2, "AA": 40.5, "CAT": 389.0, "TMUS": 226.0, "VZ": 41.8,
}


def _weekdays_ending(end_date: date, count: int) -> List[str]:
    days: List[str] = []
    cur = end_date
    while len(days) < count:
        if cur.weekday() < 5:
            days.append(cur.isoformat())
        cur -= timedelta(days=1)
    days.reverse()
    return days


def main() -> None:
    rng = random.Random(20261228)
    universe = json.loads(PAIRS_PATH.read_text(encoding="utf-8"))
    symbols = universe["symbols"]
    links = universe["links"]
    symbols_by_ticker = {s["ticker"]: s for s in symbols}

    n_days = 240
    dates = _weekdays_ending(date(2026, 12, 25), n_days)

    # Latent market & sector factors so correlations feel realistic
    global_factor = [rng.gauss(0.0005, 0.0085) for _ in range(n_days)]
    sectors = sorted({s["sector"] for s in symbols})
    sector_factors: Dict[str, List[float]] = {
        sec: [rng.gauss(0.0003, 0.007) for _ in range(n_days)] for sec in sectors
    }

    # Build FX path (USD/INR gradual drift ~ +3.2%/yr with realistic noise)
    fx_map: Dict[str, float] = {}
    fx_val = 84.90
    for d in dates:
        fx_val *= 1.0 + rng.gauss(0.00012, 0.0022)
        fx_map[d] = round(fx_val, 4)

    # Generate raw prices (local currency) with lag-1 transmission US(t-1) -> IN(t)
    raw_series: Dict[str, Dict[str, float]] = {"USDINR=X": fx_map}
    # Inject a few dramatic recent divergences for the UI hero cards
    recent_boost: Dict[str, float] = {
        "ACN": 0.008, "CTSH": 0.006, "EPAM": 0.009, "LLY": 0.007,
        "AA": 0.008, "TSLA": -0.007, "TMPV.NS": 0.004,
        "INFY.NS": -0.002, "HINDALCO.NS": -0.003, "SUNPHARMA.NS": -0.001,
    }

    for sym in symbols:
        t = sym["ticker"]
        if t == "USDINR=X":
            continue
        sec = sym["sector"]
        country = sym["country"]
        is_us = country == "US"
        p = BASE_PRICES.get(t, 100.0)
        series: Dict[str, float] = {}
        vol_scale = 0.65 if sym["is_benchmark"] else 1.0
        for i, d in enumerate(dates):
            # Indian stocks partially inherit prior-day global & sector factor
            if i == 0:
                series[d] = round(p, 4)
                continue
            lag_idx = i if is_us else i - 1
            gf = global_factor[lag_idx]
            sf = sector_factors[sec][lag_idx]
            idio = rng.gauss(0.0001, 0.0095 * vol_scale)
            drift = 0.0
            if i >= n_days - 20 and t in recent_boost:
                drift = recent_boost[t]
            ret = (0.55 * gf + 0.55 * sf) * (0.85 if is_us else 0.72) + idio + drift
            # Special final-day US catalyst move for "While India Slept"
            if i == n_days - 1 and t in {"ACN", "CTSH", "EPAM", "NVDA", "JPM", "AA", "LLY", "TSLA", "XOM"}:
                shock = {
                    "ACN": 0.036, "CTSH": 0.029, "EPAM": 0.044, "NVDA": 0.031,
                    "JPM": 0.018, "AA": 0.041, "LLY": 0.024, "TSLA": -0.038, "XOM": 0.016,
                }[t]
                ret = shock
            p = max(1.0, p * (1.0 + max(-0.12, min(0.12, ret))))
            series[d] = round(p, 4)
        raw_series[t] = series

    # Normalize all series to USD using real analytics.py
    usd_series: Dict[str, Dict[str, float]] = {}
    for sym in symbols:
        t = sym["ticker"]
        if t == "USDINR=X":
            usd_series[t] = raw_series[t]
        else:
            usd_series[t] = normalize_series_to_usd(raw_series[t], sym["currency"], fx_map)

    # Compute pair metrics using real analytics.py
    metrics: List[PairMetrics] = []
    for link in links:
        src, tgt, rel = link["source"], link["target"], link["relationship"]
        m = compute_pair_metrics(src, tgt, rel, usd_series[src], usd_series[tgt])
        if m is not None:
            metrics.append(m)

    brief = build_while_india_slept_brief(metrics, symbols_by_ticker, top_n=10)

    # Generate realistic synthetic ADR series anchored to underlying NSE * ratio / FX
    adr_defs = json.loads(ADRS_PATH.read_text(encoding="utf-8")).get("adrs", [])
    adr_prices_usd: Dict[str, Dict[str, float]] = {}
    nse_prices_inr: Dict[str, Dict[str, float]] = {}
    base_bias = {"INFY": 0.012, "HDB": 0.048, "IBN": 0.018, "WIT": -0.008, "RDY": 0.009}
    for item in adr_defs:
        adr_t = item["adr_ticker"]
        nse_t = item["nse_ticker"]
        ratio = float(item["nse_shares_per_adr"])
        if nse_t not in raw_series:
            continue
        nse_prices_inr[nse_t] = raw_series[nse_t]
        ser_adr: Dict[str, float] = {}
        bias = base_bias.get(adr_t, 0.01)
        for d in dates:
            prem = bias + rng.gauss(0.0, 0.007)
            ser_adr[d] = round(((raw_series[nse_t][d] * ratio) / fx_map[d]) * (1.0 + prem), 4)
        adr_prices_usd[adr_t] = ser_adr
    adr_spreads = compute_adr_spreads(adr_defs, adr_prices_usd, nse_prices_inr, fx_map)

    # Fundamentals + per-symbol summary (keep history compact: last 120 trading days for fast client load)
    hist_dates = dates[-120:]
    symbol_records: List[Dict[str, object]] = []
    for sym in symbols:
        t = sym["ticker"]
        ser = raw_series[t]
        last_d = dates[-1]
        prev_d = dates[-2]
        d20 = dates[-21]
        d60 = dates[-61]
        d120 = dates[-121]
        last_p = ser[last_d]
        ret_1d = (last_p / ser[prev_d]) - 1.0
        ret_20d = (last_p / ser[d20]) - 1.0
        ret_60d = (last_p / ser[d60]) - 1.0
        ret_120d = (last_p / ser[d120]) - 1.0

        # Deterministic fundamentals for stocks
        is_bench = bool(sym["is_benchmark"])
        mcap_usd_b = round(rng.uniform(14.0, 260.0), 1) if not is_bench else None
        if sym["country"] == "US" and t in {"MSFT", "NVDA", "JPM", "LLY", "XOM", "V", "TSLA"}:
            mcap_usd_b = round(rng.uniform(420.0, 3100.0), 1)
        elif sym["country"] == "IN" and t in {"RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "BHARTIARTL.NS"}:
            mcap_usd_b = round(rng.uniform(110.0, 215.0), 1)

        pe_base = {
            "Information Technology": 27.0, "Financials": 16.0, "Healthcare": 28.0,
            "Energy": 12.5, "Consumer Discretionary": 26.0, "Consumer Staples": 36.0,
            "Materials": 14.0, "Industrials": 24.0, "Communication Services": 22.0,
            "Utilities": 17.5,
        }.get(sym["sector"], 20.0)
        pe = round(max(6.0, pe_base * rng.uniform(0.72, 1.42)), 2) if not is_bench else None
        pb = round(rng.uniform(1.4, 9.8), 2) if not is_bench else None
        roe = round(rng.uniform(0.09, 0.36), 4) if not is_bench else None
        rev_growth = round(rng.uniform(-0.04, 0.28), 4) if not is_bench else None
        margin = round(rng.uniform(0.06, 0.34), 4) if not is_bench else None

        # 52W / window high-low
        vals = list(ser.values())
        symbol_records.append({
            **sym,
            "last_price_local": round(last_p, 2),
            "last_date": last_d,
            "ret_1d_local": round(ret_1d, 6),
            "ret_20d_local": round(ret_20d, 6),
            "ret_60d_local": round(ret_60d, 6),
            "ret_120d_local": round(ret_120d, 6),
            "high_period_local": round(max(vals), 2),
            "low_period_local": round(min(vals), 2),
            "market_cap_usd_b": mcap_usd_b,
            "pe_ratio": pe,
            "pb_ratio": pb,
            "roe": roe,
            "rev_growth_yoy": rev_growth,
            "profit_margin": margin,
            "history": [[d, round(ser[d], 2)] for d in hist_dates],
        })

    fx_latest = fx_map[dates[-1]]
    fx_prev = fx_map[dates[-2]]
    payload = {
        "meta": {
            "is_demo": True,
            "mode": "US_TO_IN",
            "as_of_date": dates[-1],
            "synced_at_utc": datetime.now(timezone.utc).isoformat(),
            "symbol_count": len(symbols),
            "link_count": len(links),
            "metric_count": len(metrics),
            "latest_usdinr": round(fx_latest, 4),
            "usdinr_1d_pct": round(((fx_latest / fx_prev) - 1.0) * 100.0, 2),
        },
        "fx_history": [[d, round(fx_map[d], 4)] for d in hist_dates],
        "symbols": symbol_records,
        "links": links,
        "pair_metrics": [m.to_dict() for m in metrics],
        "brief": brief,
        "adr_spreads": adr_spreads,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024.0
    print(f"[Demo] Wrote {OUT_PATH} ({size_kb:.1f} KB, {len(symbol_records)} symbols, {len(metrics)} pairs)")


if __name__ == "__main__":
    main()
