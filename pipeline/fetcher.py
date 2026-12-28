"""Pluggable market data provider adapter.

Keeps third-party market API details isolated so you can swap between yfinance
(free EOD/delayed educational prototyping) and licensed providers (Twelve Data,
Finnhub, Polygon, Kite Connect, TrueData) without modifying ETL/analytics logic.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Mapping, Optional, Protocol, Sequence


@dataclass(frozen=True)
class DailyBar:
    trade_date: str
    open: Optional[float]
    high: Optional[float]
    low: Optional[float]
    close: float
    adj_close: float
    volume: Optional[int]


@dataclass(frozen=True)
class FundamentalSnapshot:
    ticker: str
    market_cap_local: Optional[float] = None
    pe_ratio: Optional[float] = None
    pb_ratio: Optional[float] = None
    roe: Optional[float] = None
    rev_growth_yoy: Optional[float] = None
    profit_margin: Optional[float] = None
    div_yield: Optional[float] = None
    beta: Optional[float] = None
    high_52w: Optional[float] = None
    low_52w: Optional[float] = None


class MarketDataProvider(Protocol):
    def fetch_daily_bars(self, tickers: Sequence[str], period: str = "2y") -> Dict[str, List[DailyBar]]:
        ...

    def fetch_fundamentals(self, tickers: Sequence[str]) -> Dict[str, FundamentalSnapshot]:
        ...


class YFinanceProvider:
    """Free EOD/delayed provider via yfinance for educational/portfolio demos."""

    def __init__(self) -> None:
        try:
            import yfinance as yf  # type: ignore
        except ImportError as exc:
            raise RuntimeError(
                "yfinance is not installed. Run `pip install -r pipeline/requirements.txt`."
            ) from exc
        self._yf = yf

    def fetch_daily_bars(self, tickers: Sequence[str], period: str = "2y") -> Dict[str, List[DailyBar]]:
        if not tickers:
            return {}
        data = self._yf.download(
            tickers=list(tickers),
            period=period,
            interval="1d",
            auto_adjust=False,
            group_by="ticker",
            threads=True,
            progress=False,
        )
        result: Dict[str, List[DailyBar]] = {t: [] for t in tickers}
        if data is None or data.empty:
            return result

        single_ticker = len(tickers) == 1
        for ticker in tickers:
            df = data if single_ticker else (data[ticker] if ticker in data.columns.get_level_values(0) else None)
            if df is None or df.empty:
                continue
            bars: List[DailyBar] = []
            for idx, row in df.dropna(subset=["Close"]).iterrows():
                dt = idx.strftime("%Y-%m-%d")
                close_v = float(row["Close"])
                adj_v = float(row["Adj Close"]) if "Adj Close" in row and row["Adj Close"] == row["Adj Close"] else close_v
                vol_raw = row["Volume"] if "Volume" in row else None
                vol_v = int(vol_raw) if vol_raw is not None and vol_raw == vol_raw else None
                bars.append(
                    DailyBar(
                        trade_date=dt,
                        open=float(row["Open"]) if row["Open"] == row["Open"] else None,
                        high=float(row["High"]) if row["High"] == row["High"] else None,
                        low=float(row["Low"]) if row["Low"] == row["Low"] else None,
                        close=close_v,
                        adj_close=adj_v,
                        volume=vol_v,
                    )
                )
            result[ticker] = bars
        return result

    def fetch_fundamentals(self, tickers: Sequence[str]) -> Dict[str, FundamentalSnapshot]:
        out: Dict[str, FundamentalSnapshot] = {}
        for ticker in tickers:
            if ticker.startswith("^") or ticker.endswith("=X") or ticker.endswith("=F"):
                continue
            try:
                info: Mapping[str, object] = self._yf.Ticker(ticker).info or {}
            except Exception:
                continue

            def _num(key: str) -> Optional[float]:
                val = info.get(key)
                if isinstance(val, (int, float)) and val == val:
                    return float(val)
                return None

            out[ticker] = FundamentalSnapshot(
                ticker=ticker,
                market_cap_local=_num("marketCap"),
                pe_ratio=_num("trailingPE") or _num("forwardPE"),
                pb_ratio=_num("priceToBook"),
                roe=_num("returnOnEquity"),
                rev_growth_yoy=_num("revenueGrowth"),
                profit_margin=_num("profitMargins"),
                div_yield=_num("dividendYield"),
                beta=_num("beta"),
                high_52w=_num("fiftyTwoWeekHigh"),
                low_52w=_num("fiftyTwoWeekLow"),
            )
        return out
