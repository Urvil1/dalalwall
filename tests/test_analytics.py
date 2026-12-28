"""Unit tests for DalalWall cross-market analytics and seed universe integrity."""

from __future__ import annotations

from datetime import date, timedelta
import json
import math
from pathlib import Path
import unittest

from pipeline.analytics import (
    align_us_to_next_india_sessions,
    build_while_india_slept_brief,
    compute_adr_spreads,
    compute_divergence_zscore,
    compute_pair_metrics,
    normalize_series_to_inr,
    normalize_series_to_usd,
    ols_beta,
    pearson_corr,
)
from pipeline.fetcher import DailyBar, FundamentalSnapshot
from pipeline.run_etl import build_web_snapshot

ROOT = Path(__file__).resolve().parent.parent


def _weekdays(start: date, count: int) -> list[str]:
    out: list[str] = []
    cur = start
    while len(out) < count:
        if cur.weekday() < 5:
            out.append(cur.isoformat())
        cur += timedelta(days=1)
    return out


class TestUniverseIntegrity(unittest.TestCase):
    def test_pairs_json_has_valid_references_and_no_duplicates(self) -> None:
        data = json.loads((ROOT / "data" / "pairs.json").read_text(encoding="utf-8"))
        symbols = data["symbols"]
        links = data["links"]

        tickers = [s["ticker"] for s in symbols]
        self.assertEqual(len(tickers), len(set(tickers)), "Duplicate tickers found in pairs.json")
        ticker_set = set(tickers)

        valid_rel = {"peer", "supplier", "customer", "macro_driver"}
        seen_links = set()
        for link in links:
            self.assertIn(link["source"], ticker_set, f"Unknown source {link['source']}")
            self.assertIn(link["target"], ticker_set, f"Unknown target {link['target']}")
            self.assertNotEqual(link["source"], link["target"])
            self.assertIn(link["relationship"], valid_rel)
            self.assertTrue(0.0 <= link["weight"] <= 1.0)
            key = (link["source"], link["target"], link["relationship"])
            self.assertNotIn(key, seen_links, f"Duplicate link {key}")
            seen_links.add(key)

        self.assertGreaterEqual(len(symbols), 70)
        self.assertGreaterEqual(len(links), 45)


class TestAnalyticsMath(unittest.TestCase):
    def test_fx_normalization_forward_fills_missing_dates(self) -> None:
        fx = {"2026-01-02": 80.0, "2026-01-06": 84.0}
        inr_prices = {"2026-01-02": 1600.0, "2026-01-05": 1600.0, "2026-01-06": 1680.0}
        usd = normalize_series_to_usd(inr_prices, "INR", fx)
        self.assertAlmostEqual(usd["2026-01-02"], 20.0, places=6)
        self.assertAlmostEqual(usd["2026-01-05"], 20.0, places=6)  # forward-filled 80.0
        self.assertAlmostEqual(usd["2026-01-06"], 20.0, places=6)  # 1680 / 84

        back_to_inr = normalize_series_to_inr({"2026-01-06": 20.0}, "USD", fx)
        self.assertAlmostEqual(back_to_inr["2026-01-06"], 1680.0, places=6)

    def test_holiday_aligned_lag1_pairing(self) -> None:
        # US closes Fri Jan 2 & Mon Jan 5; India closed Mon Jan 5 (holiday), opens Tue Jan 6.
        us_ret = {"2026-01-02": 0.01, "2026-01-05": 0.03}
        in_ret = {"2026-01-06": 0.02}
        aligned = align_us_to_next_india_sessions(us_ret, in_ret)
        self.assertEqual(len(aligned), 1)
        self.assertEqual(aligned[0][0], "2026-01-05")  # latest prior US close
        self.assertEqual(aligned[0][1], "2026-01-06")
        self.assertAlmostEqual(aligned[0][2], 0.03)

    def test_lag1_beta_and_corr_on_exact_linear_transmission(self) -> None:
        days = _weekdays(date(2026, 1, 2), 140)
        # Generate oscillating US returns and make India follow previous US day with beta = 0.8
        us_rets = [0.015 * math.sin(i * 0.4) + 0.005 * math.cos(i * 1.1) for i in range(len(days))]
        us_prices: dict[str, float] = {}
        in_prices: dict[str, float] = {}
        p_us = 100.0
        p_in = 100.0
        for i, d in enumerate(days):
            if i > 0:
                p_us *= 1.0 + us_rets[i]
                p_in *= 1.0 + (0.8 * us_rets[i - 1])
            us_prices[d] = p_us
            in_prices[d] = p_in

        m = compute_pair_metrics("ACN", "INFY.NS", "peer", us_prices, in_prices, window_corr=90)
        self.assertIsNotNone(m)
        assert m is not None
        self.assertIsNotNone(m.lag1_corr_90d)
        self.assertIsNotNone(m.lag1_beta_90d)
        self.assertGreater(m.lag1_corr_90d, 0.999)
        self.assertAlmostEqual(m.lag1_beta_90d, 0.8, places=3)

    def test_divergence_zscore_detects_sharp_breakout(self) -> None:
        days = _weekdays(date(2025, 6, 2), 230)
        src: dict[str, float] = {}
        tgt: dict[str, float] = {}
        ps, pt = 100.0, 100.0
        for i, d in enumerate(days):
            # Track tightly for first 210 days, then target surges independently
            base_move = 0.004 * math.sin(i * 0.3)
            extra = 0.012 if i >= 210 else 0.0005 * math.cos(i * 0.7)
            ps *= 1.0 + base_move
            pt *= 1.0 + base_move + extra
            src[d] = ps
            tgt[d] = pt

        r_src, r_tgt, spread, z = compute_divergence_zscore(src, tgt, window=20, lookback=180)
        self.assertIsNotNone(r_src)
        self.assertIsNotNone(r_tgt)
        self.assertIsNotNone(spread)
        self.assertIsNotNone(z)
        assert z is not None and spread is not None
        self.assertGreater(spread, 0.15)
        self.assertGreater(z, 2.0)

    def test_pearson_and_beta_edge_cases(self) -> None:
        self.assertIsNone(pearson_corr([1.0], [1.0]))
        self.assertIsNone(pearson_corr([2.0, 2.0, 2.0], [1.0, 2.0, 3.0]))
        self.assertIsNone(ols_beta([5.0, 5.0, 5.0], [1.0, 2.0, 3.0]))

    def test_while_india_slept_brief_ranking(self) -> None:
        days = _weekdays(date(2026, 1, 2), 120)
        us_prices: dict[str, float] = {}
        in_prices: dict[str, float] = {}
        pu, pi = 100.0, 100.0
        for i, d in enumerate(days):
            ru = 0.04 if i == len(days) - 1 else 0.01 * math.sin(i * 0.5)
            ri = 0.7 * (0.01 * math.sin((i - 1) * 0.5)) if i > 0 else 0.0
            pu *= 1.0 + ru
            pi *= 1.0 + ri
            us_prices[d] = pu
            in_prices[d] = pi

        m = compute_pair_metrics("ACN", "INFY.NS", "peer", us_prices, in_prices)
        assert m is not None
        sym_map = {
            "ACN": {"name": "Accenture", "country": "US", "sector": "IT"},
            "INFY.NS": {"name": "Infosys", "country": "IN", "sector": "IT"},
        }
        brief = build_while_india_slept_brief([m], sym_map, top_n=5)
        self.assertEqual(len(brief["top_ripples"]), 1)
        ripple = brief["top_ripples"][0]
        self.assertEqual(ripple["us_ticker"], "ACN")
        self.assertEqual(ripple["in_ticker"], "INFY.NS")
        self.assertGreater(ripple["implied_in_move_pct"], 1.5)

    def test_build_web_snapshot_schema(self) -> None:
        universe = {
            "symbols": [
                {"ticker": "ACN", "exchange": "NYSE", "name": "Accenture", "country": "US", "sector": "IT", "currency": "USD", "is_benchmark": False},
                {"ticker": "INFY.NS", "exchange": "NSE", "name": "Infosys", "country": "IN", "sector": "IT", "currency": "INR", "is_benchmark": False},
                {"ticker": "MISSING.NS", "exchange": "NSE", "name": "Missing", "country": "IN", "sector": "IT", "currency": "INR", "is_benchmark": False},
            ],
            "links": [
                {"source": "ACN", "target": "INFY.NS", "relationship": "peer", "weight": 0.9, "rationale": "Peer"},
                {"source": "ACN", "target": "MISSING.NS", "relationship": "peer", "weight": 0.5, "rationale": "Missing"},
            ],
        }
        fx_bars = [
            DailyBar("2026-12-23", 84.0, 84.2, 83.9, 84.0, 84.0, 0),
            DailyBar("2026-12-24", 84.0, 85.1, 84.0, 85.0, 85.0, 0),
        ]
        bars = {
            "ACN": [DailyBar("2026-12-23", 350, 352, 349, 350, 350, 1000), DailyBar("2026-12-24", 350, 360, 350, 357, 357, 1200)],
            "INFY.NS": [DailyBar("2026-12-23", 1800, 1810, 1790, 1800, 1800, 2000), DailyBar("2026-12-24", 1800, 1840, 1800, 1836, 1836, 2500)],
        }
        funds = {
            "ACN": FundamentalSnapshot(ticker="ACN", market_cap_local=220e9, pe_ratio=28.5),
            "INFY.NS": FundamentalSnapshot(ticker="INFY.NS", market_cap_local=7.65e12, pe_ratio=26.1),
        }
        snap = build_web_snapshot(universe, bars, fx_bars, funds, [], {"top_ripples": [], "notable_divergences": []}, "US_TO_IN", "2026-12-24")
        self.assertFalse(snap["meta"]["is_demo"])
        self.assertEqual(snap["meta"]["symbol_count"], 2)
        self.assertEqual(snap["meta"]["link_count"], 1)
        self.assertEqual(snap["meta"]["skipped_tickers"], ["MISSING.NS"])
        infy = next(s for s in snap["symbols"] if s["ticker"] == "INFY.NS")
        self.assertAlmostEqual(infy["market_cap_usd_b"], 90.0, places=2)  # 7.65e12 / 85 / 1e9

    def test_compute_adr_spreads_ratios(self) -> None:
        adrs = [
            {"adr_ticker": "HDB", "nse_ticker": "HDFCBANK.NS", "name": "HDFC Bank", "sector": "Financials", "nse_shares_per_adr": 3, "exchange": "NYSE"},
            {"adr_ticker": "INFY", "nse_ticker": "INFY.NS", "name": "Infosys", "sector": "IT", "nse_shares_per_adr": 1, "exchange": "NYSE"},
        ]
        fx = {"2026-12-24": 85.0}
        # HDB 1:3 ratio: ADR $63 * 85 / 3 = ₹1785 vs NSE ₹1700 -> +5.0% premium
        adr_prices = {"HDB": {"2026-12-24": 63.0}, "INFY": {"2026-12-24": 20.0}}
        nse_prices = {"HDFCBANK.NS": {"2026-12-24": 1700.0}, "INFY.NS": {"2026-12-24": 1700.0}}
        spreads = compute_adr_spreads(adrs, adr_prices, nse_prices, fx)
        self.assertEqual(len(spreads), 2)
        hdb = spreads[0]  # sorted by |premium_pct| desc
        self.assertEqual(hdb["adr_ticker"], "HDB")
        self.assertAlmostEqual(float(hdb["implied_inr_per_share"]), 1785.0, places=2)
        self.assertAlmostEqual(float(hdb["premium_pct"]), 5.0, places=2)
        infy = spreads[1]
        self.assertAlmostEqual(float(infy["premium_pct"]), 0.0, places=2)


if __name__ == "__main__":
    unittest.main()
