"""Run a research-only signal markout directly against the quote archive."""
from __future__ import annotations

import argparse
import json

from scripts.book_ticker_markout import evaluate_book_ticker_markouts
from scripts.book_ticker_sqlite_adapter import load_book_ticker_quotes


def evaluate_sqlite_signal_markout(
    db_path: str, *, symbol: str, side: str, decision_time_ms: int,
    round_trip_fee_bps: float, round_trip_slippage_bps: float,
    funding_cost_bps: float = 0.0,
    horizons_ms: tuple[int, ...] = (60_000, 300_000, 900_000, 3_600_000),
    max_feed_latency_ms: int = 2_000,
    quote_limit: int = 250_000,
) -> dict:
    """Load bounded quotes and score one hypothetical signal reference."""
    quotes = load_book_ticker_quotes(
        db_path, symbol=symbol, start_ts_ms=decision_time_ms,
        end_ts_ms=decision_time_ms + max(horizons_ms),
        limit=quote_limit,
    )
    result = evaluate_book_ticker_markouts(
        side=side, decision_time_ms=decision_time_ms, quotes=quotes,
        horizons_ms=horizons_ms, round_trip_fee_bps=round_trip_fee_bps,
        round_trip_slippage_bps=round_trip_slippage_bps,
        funding_cost_bps=funding_cost_bps,
        max_feed_latency_ms=max_feed_latency_ms,
    )
    return {
        "symbol": symbol.strip().upper(),
        "quote_rows_loaded": len(quotes),
        "source": "research_sqlite_book_ticker_quotes",
        "costs_are_assumptions": True,
        **result,
    }


def _positive_int_list(raw: str) -> tuple[int, ...]:
    try:
        values = tuple(int(part.strip()) for part in raw.split(","))
    except (TypeError, ValueError):
        raise argparse.ArgumentTypeError("horizons must be comma-separated positive minutes")
    if not values or any(value <= 0 for value in values) or len(set(values)) != len(values):
        raise argparse.ArgumentTypeError("horizons must be unique positive minutes")
    return tuple(value * 60_000 for value in values)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, help="Path to the research collector SQLite DB")
    parser.add_argument("--symbol", required=True, help="BingX symbol, e.g. BTC-USDT")
    parser.add_argument("--side", required=True, choices=("LONG", "SHORT"))
    parser.add_argument("--decision-time-ms", required=True, type=int)
    parser.add_argument("--round-trip-fee-bps", required=True, type=float)
    parser.add_argument("--round-trip-slippage-bps", required=True, type=float)
    parser.add_argument("--funding-cost-bps", type=float, default=0.0)
    parser.add_argument("--horizons-minutes", type=_positive_int_list, default=(60_000, 300_000, 900_000, 3_600_000))
    parser.add_argument("--max-feed-latency-ms", type=int, default=2_000)
    parser.add_argument("--quote-limit", type=int, default=250_000)
    args = parser.parse_args()
    result = evaluate_sqlite_signal_markout(
        args.db, symbol=args.symbol, side=args.side,
        decision_time_ms=args.decision_time_ms,
        round_trip_fee_bps=args.round_trip_fee_bps,
        round_trip_slippage_bps=args.round_trip_slippage_bps,
        funding_cost_bps=args.funding_cost_bps,
        horizons_ms=args.horizons_minutes,
        max_feed_latency_ms=args.max_feed_latency_ms,
        quote_limit=args.quote_limit,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
