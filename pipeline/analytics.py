"""Core India <-> US analytics engine (pure Python stdlib, zero external deps).

Computes:
1. FX-normalized price series (INR -> USD and USD -> INR) using forward-filled USD/INR.
2. Daily log returns on aligned trading dates.
3. Contemporaneous rolling correlation (e.g., 90 trading days).
4. Holiday-aware lag-1 ripple correlation & beta: US session t_u -> next open India session t_i.
5. 20D FX-adjusted cumulative return spread and divergence z-score vs. historical spread.
6. "While India Slept" US-to-India daily brief ranking.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import date
import math
from typing import Dict, Iterable, List, Mapping, Optional, Sequence, Tuple


@dataclass(frozen=True)
class PairMetrics:
    source: str
    target: str
    relationship: str
    as_of_date: str
    sample_days: int
    corr_90d: Optional[float]
    lag1_corr_90d: Optional[float]
    lag1_beta_90d: Optional[float]
    ret_source_1d_usd: Optional[float]
    ret_target_1d_usd: Optional[float]
    ret_source_20d_usd: Optional[float]
    ret_target_20d_usd: Optional[float]
    ret_spread_20d_usd: Optional[float]
    divergence_z_20d: Optional[float]

    def to_dict(self) -> Dict[str, object]:
        return asdict(self)


def _lookup_fx(fx_sorted_dates: Sequence[str], fx_map: Mapping[str, float], target_date: str) -> Optional[float]:
    """Return USD/INR close on target_date or most recent prior date (forward fill)."""
    if target_date in fx_map:
        return fx_map[target_date]
    # Binary search for rightmost date <= target_date
    lo, hi = 0, len(fx_sorted_dates) - 1
    ans = -1
    while lo <= hi:
        mid = (lo + hi) // 2
        if fx_sorted_dates[mid] <= target_date:
            ans = mid
            lo = mid + 1
        else:
            hi = mid - 1
    if ans >= 0:
        return fx_map[fx_sorted_dates[ans]]
    return None


def normalize_series_to_usd(
    prices: Mapping[str, float],
    currency: str,
    fx_usdinr: Mapping[str, float],
) -> Dict[str, float]:
    """Convert a {YYYY-MM-DD: adj_close} series into USD.

    - USD series are returned unchanged (filtering non-positive prices).
    - INR series are divided by USD/INR on that date (or prior available FX date).
    """
    curr = currency.upper()
    if curr == "USD":
        return {d: float(p) for d, p in sorted(prices.items()) if p and p > 0}
    if curr != "INR":
        raise ValueError(f"Unsupported currency: {currency}")

    fx_sorted = sorted(fx_usdinr.keys())
    out: Dict[str, float] = {}
    for d in sorted(prices.keys()):
        p = prices[d]
        if not p or p <= 0:
            continue
        fx = _lookup_fx(fx_sorted, fx_usdinr, d)
        if fx and fx > 0:
            out[d] = float(p) / float(fx)
    return out


def normalize_series_to_inr(
    prices: Mapping[str, float],
    currency: str,
    fx_usdinr: Mapping[str, float],
) -> Dict[str, float]:
    """Convert a {YYYY-MM-DD: adj_close} series into INR."""
    curr = currency.upper()
    if curr == "INR":
        return {d: float(p) for d, p in sorted(prices.items()) if p and p > 0}
    if curr != "USD":
        raise ValueError(f"Unsupported currency: {currency}")

    fx_sorted = sorted(fx_usdinr.keys())
    out: Dict[str, float] = {}
    for d in sorted(prices.keys()):
        p = prices[d]
        if not p or p <= 0:
            continue
        fx = _lookup_fx(fx_sorted, fx_usdinr, d)
        if fx and fx > 0:
            out[d] = float(p) * float(fx)
    return out


def compute_log_returns(prices: Mapping[str, float]) -> Dict[str, float]:
    """Compute daily log returns ln(P_t / P_{t-1}) keyed by date."""
    dates = sorted(prices.keys())
    returns: Dict[str, float] = {}
    for i in range(1, len(dates)):
        prev_p = prices[dates[i - 1]]
        curr_p = prices[dates[i]]
        if prev_p > 0 and curr_p > 0:
            returns[dates[i]] = math.log(curr_p / prev_p)
    return returns


def compute_simple_returns(prices: Mapping[str, float]) -> Dict[str, float]:
    """Compute daily simple returns (P_t / P_{t-1}) - 1 keyed by date."""
    dates = sorted(prices.keys())
    returns: Dict[str, float] = {}
    for i in range(1, len(dates)):
        prev_p = prices[dates[i - 1]]
        curr_p = prices[dates[i]]
        if prev_p > 0 and curr_p > 0:
            returns[dates[i]] = (curr_p / prev_p) - 1.0
    return returns


def pearson_corr(xs: Sequence[float], ys: Sequence[float]) -> Optional[float]:
    """Return Pearson correlation coefficient, or None if insufficient variance/data."""
    n = len(xs)
    if n < 2 or n != len(ys):
        return None
    mx = sum(xs) / n
    my = sum(ys) / n
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    dx = sum((x - mx) ** 2 for x in xs)
    dy = sum((y - my) ** 2 for y in ys)
    denom = math.sqrt(dx * dy)
    if denom == 0:
        return None
    return num / denom


def ols_beta(xs: Sequence[float], ys: Sequence[float]) -> Optional[float]:
    """Return OLS slope Cov(x, y) / Var(x): expected y move per 1-unit x move."""
    n = len(xs)
    if n < 2 or n != len(ys):
        return None
    mx = sum(xs) / n
    my = sum(ys) / n
    cov = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    var_x = sum((x - mx) ** 2 for x in xs)
    if var_x == 0:
        return None
    return cov / var_x


def align_us_to_next_india_sessions(
    us_returns: Mapping[str, float],
    in_returns: Mapping[str, float],
    max_calendar_gap_days: int = 5,
) -> List[Tuple[str, str, float, float]]:
    """Pair each India session t_i with the LATEST strictly prior US session t_u.

    Because US markets close around 02:30-03:30 AM IST, the US session on date t_u
    completes strictly before the NSE open on t_i > t_u. Matching each India date
    to the latest prior US close cleanly handles weekends, Diwali, and Thanksgiving.
    Pairs separated by > max_calendar_gap_days are skipped to avoid stale jumps.
    """
    return _pair_each_india_to_latest_prior_us(us_returns, in_returns, max_calendar_gap_days)


def _pair_each_india_to_latest_prior_us(
    us_returns: Mapping[str, float],
    in_returns: Mapping[str, float],
    max_calendar_gap_days: int = 5,
) -> List[Tuple[str, str, float, float]]:
    us_dates = sorted(us_returns.keys())
    if not us_dates:
        return []
    aligned: List[Tuple[str, str, float, float]] = []
    for in_date in sorted(in_returns.keys()):
        # Binary search for last US date strictly less than in_date
        lo, hi = 0, len(us_dates) - 1
        idx = -1
        while lo <= hi:
            mid = (lo + hi) // 2
            if us_dates[mid] < in_date:
                idx = mid
                lo = mid + 1
            else:
                hi = mid - 1
        if idx < 0:
            continue
        us_date = us_dates[idx]
        gap = (date.fromisoformat(in_date) - date.fromisoformat(us_date)).days
        if 1 <= gap <= max_calendar_gap_days:
            aligned.append((us_date, in_date, us_returns[us_date], in_returns[in_date]))
    return aligned


def rolling_n_day_return(prices: Mapping[str, float], window: int = 20) -> Dict[str, float]:
    """Compute rolling window simple return (P_t / P_{t-window}) - 1."""
    dates = sorted(prices.keys())
    out: Dict[str, float] = {}
    for i in range(window, len(dates)):
        base = prices[dates[i - window]]
        curr = prices[dates[i]]
        if base > 0 and curr > 0:
            out[dates[i]] = (curr / base) - 1.0
    return out


def compute_divergence_zscore(
    source_usd: Mapping[str, float],
    target_usd: Mapping[str, float],
    window: int = 20,
    lookback: int = 180,
) -> Tuple[Optional[float], Optional[float], Optional[float], Optional[float]]:
    """Return (ret_source_20d, ret_target_20d, spread_20d, divergence_z_score).

    spread_20d = target_20d_usd - source_20d_usd on overlapping trading dates.
    z-score compares the latest spread against its mean & std over the trailing `lookback` overlaps.
    """
    common_dates = sorted(set(source_usd.keys()) & set(target_usd.keys()))
    if len(common_dates) <= window:
        return None, None, None, None

    src_common = {d: source_usd[d] for d in common_dates}
    tgt_common = {d: target_usd[d] for d in common_dates}

    src_ret = rolling_n_day_return(src_common, window=window)
    tgt_ret = rolling_n_day_return(tgt_common, window=window)
    ret_dates = sorted(set(src_ret.keys()) & set(tgt_ret.keys()))
    if not ret_dates:
        return None, None, None, None

    spreads = [tgt_ret[d] - src_ret[d] for d in ret_dates]
    latest_d = ret_dates[-1]
    latest_src = src_ret[latest_d]
    latest_tgt = tgt_ret[latest_d]
    latest_spread = spreads[-1]

    hist = spreads[-lookback:] if len(spreads) > lookback else spreads
    if len(hist) < 20:
        return latest_src, latest_tgt, latest_spread, None

    mean_s = sum(hist) / len(hist)
    var_s = sum((x - mean_s) ** 2 for x in hist) / (len(hist) - 1)
    std_s = math.sqrt(var_s)
    z = (latest_spread - mean_s) / std_s if std_s > 0 else None
    return latest_src, latest_tgt, latest_spread, z


def compute_pair_metrics(
    source_ticker: str,
    target_ticker: str,
    relationship: str,
    source_prices_usd: Mapping[str, float],
    target_prices_usd: Mapping[str, float],
    window_corr: int = 90,
    window_div: int = 20,
    lookback_div: int = 180,
) -> Optional[PairMetrics]:
    """Compute all cross-border pair metrics from USD-normalized price series."""
    src_simple = compute_simple_returns(source_prices_usd)
    tgt_simple = compute_simple_returns(target_prices_usd)
    src_log = compute_log_returns(source_prices_usd)
    tgt_log = compute_log_returns(target_prices_usd)

    common_ret_dates = sorted(set(src_log.keys()) & set(tgt_log.keys()))
    if not common_ret_dates:
        return None

    as_of = max(max(source_prices_usd.keys()), max(target_prices_usd.keys()))
    corr_dates = common_ret_dates[-window_corr:]
    corr_90d = pearson_corr(
        [src_log[d] for d in corr_dates],
        [tgt_log[d] for d in corr_dates],
    ) if len(corr_dates) >= 15 else None

    aligned_lag = _pair_each_india_to_latest_prior_us(src_simple, tgt_simple)
    lag_slice = aligned_lag[-window_corr:]
    if len(lag_slice) >= 15:
        us_xs = [row[2] for row in lag_slice]
        in_ys = [row[3] for row in lag_slice]
        lag1_corr = pearson_corr(us_xs, in_ys)
        lag1_beta = ols_beta(us_xs, in_ys)
    else:
        lag1_corr, lag1_beta = None, None

    ret_src_1d = src_simple[max(src_simple.keys())] if src_simple else None
    ret_tgt_1d = tgt_simple[max(tgt_simple.keys())] if tgt_simple else None

    r_src_20, r_tgt_20, spread_20, div_z = compute_divergence_zscore(
        source_prices_usd,
        target_prices_usd,
        window=window_div,
        lookback=lookback_div,
    )

    def _r(val: Optional[float], digits: int = 5) -> Optional[float]:
        return round(val, digits) if val is not None else None

    return PairMetrics(
        source=source_ticker,
        target=target_ticker,
        relationship=relationship,
        as_of_date=as_of,
        sample_days=len(corr_dates),
        corr_90d=_r(corr_90d, 5),
        lag1_corr_90d=_r(lag1_corr, 5),
        lag1_beta_90d=_r(lag1_beta, 5),
        ret_source_1d_usd=_r(ret_src_1d, 6),
        ret_target_1d_usd=_r(ret_tgt_1d, 6),
        ret_source_20d_usd=_r(r_src_20, 6),
        ret_target_20d_usd=_r(r_tgt_20, 6),
        ret_spread_20d_usd=_r(spread_20, 6),
        divergence_z_20d=_r(div_z, 4),
    )


def build_while_india_slept_brief(
    metrics_list: Iterable[PairMetrics],
    symbols_by_ticker: Mapping[str, Mapping[str, object]],
    top_n: int = 8,
) -> Dict[str, object]:
    """Rank US -> India overnight ripple cards by |expected move| = |US_1d * lag1_beta|."""
    candidates: List[Dict[str, object]] = []
    for m in metrics_list:
        src_meta = symbols_by_ticker.get(m.source, {})
        tgt_meta = symbols_by_ticker.get(m.target, {})
        if src_meta.get("country") != "US" or tgt_meta.get("country") != "IN":
            continue
        if src_meta.get("is_benchmark") or tgt_meta.get("is_benchmark"):
            continue
        if m.ret_source_1d_usd is None or m.lag1_beta_90d is None:
            continue
        implied_move = m.ret_source_1d_usd * m.lag1_beta_90d
        candidates.append({
            "us_ticker": m.source,
            "us_name": src_meta.get("name", m.source),
            "in_ticker": m.target,
            "in_name": tgt_meta.get("name", m.target),
            "sector": tgt_meta.get("sector", ""),
            "relationship": m.relationship,
            "us_1d_pct": round(m.ret_source_1d_usd * 100.0, 2),
            "lag1_corr_90d": m.lag1_corr_90d,
            "lag1_beta_90d": m.lag1_beta_90d,
            "implied_in_move_pct": round(implied_move * 100.0, 2),
            "divergence_z_20d": m.divergence_z_20d,
            "signal_strength": round(abs(implied_move) * 100.0, 3),
        })

    ranked = sorted(candidates, key=lambda row: row["signal_strength"], reverse=True)
    divergences = sorted(
        [m.to_dict() for m in metrics_list if m.divergence_z_20d is not None and abs(m.divergence_z_20d) >= 1.8],
        key=lambda row: abs(float(row["divergence_z_20d"] or 0.0)),
        reverse=True,
    )
    return {
        "top_ripples": ranked[:top_n],
        "notable_divergences": divergences[:top_n],
    }


def compute_adr_spreads(
    adr_defs: Sequence[Mapping[str, object]],
    adr_prices_usd: Mapping[str, Mapping[str, float]],
    nse_prices_inr: Mapping[str, Mapping[str, float]],
    fx_usdinr: Mapping[str, float],
    history_days: int = 60,
) -> List[Dict[str, object]]:
    """Compute implied INR price per NSE share and ADR premium/discount % history.

    implied_inr_per_share(t) = (ADR_USD(t) * USDINR(t)) / nse_shares_per_adr
    premium_pct(t) = ((implied_inr_per_share(t) / NSE_INR(t)) - 1) * 100
    """
    fx_sorted = sorted(fx_usdinr.keys())
    results: List[Dict[str, object]] = []

    for item in adr_defs:
        adr_t = str(item["adr_ticker"])
        nse_t = str(item["nse_ticker"])
        ratio = float(item["nse_shares_per_adr"])
        if ratio <= 0:
            continue

        adr_ser = adr_prices_usd.get(adr_t, {})
        nse_ser = nse_prices_inr.get(nse_t, {})
        common_dates = sorted(set(adr_ser.keys()) & set(nse_ser.keys()))
        if not common_dates:
            continue

        hist_points: List[List[object]] = []
        premiums: List[float] = []
        latest_implied = 0.0
        latest_adr = 0.0
        latest_nse = 0.0
        latest_fx = 0.0
        latest_date = common_dates[-1]

        for d in common_dates[-history_days:]:
            fx = _lookup_fx(fx_sorted, fx_usdinr, d)
            if not fx or fx <= 0:
                continue
            adr_p = float(adr_ser[d])
            nse_p = float(nse_ser[d])
            if adr_p <= 0 or nse_p <= 0:
                continue
            implied = (adr_p * float(fx)) / ratio
            prem_pct = ((implied / nse_p) - 1.0) * 100.0
            hist_points.append([d, round(prem_pct, 2)])
            premiums.append(prem_pct)
            latest_implied = implied
            latest_adr = adr_p
            latest_nse = nse_p
            latest_fx = float(fx)
            latest_date = d

        if not premiums:
            continue

        recent_20 = premiums[-20:]
        avg_20 = sum(recent_20) / len(recent_20)
        results.append({
            "adr_ticker": adr_t,
            "nse_ticker": nse_t,
            "name": str(item.get("name", adr_t)),
            "sector": str(item.get("sector", "")),
            "exchange": str(item.get("exchange", "NYSE")),
            "nse_shares_per_adr": ratio,
            "as_of_date": latest_date,
            "adr_price_usd": round(latest_adr, 2),
            "nse_price_inr": round(latest_nse, 2),
            "fx_usdinr": round(latest_fx, 4),
            "implied_inr_per_share": round(latest_implied, 2),
            "premium_pct": round(premiums[-1], 2),
            "avg_premium_20d_pct": round(avg_20, 2),
            "min_premium_60d_pct": round(min(premiums), 2),
            "max_premium_60d_pct": round(max(premiums), 2),
            "spread_history": hist_points,
        })

    return sorted(results, key=lambda r: abs(float(r["premium_pct"])), reverse=True)
