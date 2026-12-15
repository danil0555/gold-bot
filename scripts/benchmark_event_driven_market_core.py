"""Synthetic bounded-load benchmark for the isolated event-driven research core.

This measures Python-level normalization, rolling-feature updates and
single-flight coalescing on the runner. It is not a FadeHost benchmark and
does not connect to BingX, main.py, the database, Telegram or order execution.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
import time
import tracemalloc
from pathlib import Path
from typing import Any

# Running a file from scripts/ sets sys.path[0] to that directory. Add the
# repository root so the namespace-package import below also works in CI.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scripts.event_driven_market_core import (
    RollingTradeFeatures,
    SingleFlightSymbolScheduler,
    TradeEventNormalizer,
)

DEFAULT_SYMBOLS = (
    "BTC-USDT", "ETH-USDT", "BNB-USDT", "SOL-USDT", "XRP-USDT",
    "DOGE-USDT", "ADA-USDT", "AVAX-USDT", "LINK-USDT", "LTC-USDT",
    "TRX-USDT", "DOT-USDT", "BCH-USDT", "SUI-USDT",
)


def _percentile(samples: list[int], percentile: float) -> float | None:
    if not samples:
        return None
    ordered = sorted(samples)
    index = max(0, min(len(ordered) - 1, math.ceil(percentile * len(ordered)) - 1))
    return ordered[index] / 1_000_000.0


def run_benchmark(
    events_per_symbol: int = 1_500,
    symbols: tuple[str, ...] = DEFAULT_SYMBOLS,
) -> dict[str, Any]:
    if events_per_symbol < 1:
        raise ValueError("events_per_symbol must be >= 1")
    if not symbols or len(set(symbols)) != len(symbols):
        raise ValueError("symbols must be a non-empty unique sequence")

    tracemalloc.start()
    normalizer = TradeEventNormalizer(max_seen_per_symbol=max(5_000, events_per_symbol + 1))
    features = {symbol: RollingTradeFeatures(symbol, window_ms=60_000, max_events=5_000)
                for symbol in symbols}
    scheduler = SingleFlightSymbolScheduler(max_symbols=len(symbols))

    # Mark and start every symbol first. Incoming bursts while running should
    # coalesce into one follow-up per symbol, never duplicate active work.
    for symbol in symbols:
        if scheduler.mark_dirty(symbol) != "queued":
            raise RuntimeError("initial symbol queue unexpectedly rejected a symbol")
    for expected in symbols:
        started = scheduler.start_next()
        if started != expected:
            raise RuntimeError("scheduler order/in-flight invariant failed")

    latencies_ns: list[int] = []
    accepted = 0
    base_ts = 1_800_000_000_000
    start_all = time.perf_counter_ns()

    for symbol_index, symbol in enumerate(symbols):
        for event_index in range(events_per_symbol):
            exchange_ts = base_ts + event_index * 1_000
            payload = {
                "t": f"{symbol_index}:{event_index}",
                "T": exchange_ts,
                "p": str(100.0 + ((event_index + symbol_index) % 97) * 0.01),
                "q": str(0.1 + (event_index % 11) * 0.01),
                "m": bool(event_index % 2 == 0),
                "s": symbol,
            }
            started_ns = time.perf_counter_ns()
            result = normalizer.normalize(
                symbol, payload, received_ts_ms=exchange_ts + 20, stream_epoch=1
            )
            if result.event is None:
                raise RuntimeError(f"normalizer rejected synthetic event: {result.reason}")
            if features[symbol].add(result.event) != "accepted":
                raise RuntimeError("feature accumulator rejected ordered synthetic event")
            if scheduler.mark_dirty(symbol) != "coalesced_running":
                raise RuntimeError("running symbol event did not coalesce")
            latencies_ns.append(time.perf_counter_ns() - started_ns)
            accepted += 1

    for symbol in symbols:
        if scheduler.complete(symbol) != "requeued_dirty":
            raise RuntimeError("in-flight burst did not schedule exactly one follow-up")
    followups = 0
    while True:
        symbol = scheduler.start_next()
        if symbol is None:
            break
        if scheduler.complete(symbol) != "completed":
            raise RuntimeError("follow-up scheduler completion failed")
        followups += 1

    elapsed_ns = time.perf_counter_ns() - start_all
    current_bytes, peak_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    snapshots = [features[symbol].snapshot(base_ts + (events_per_symbol - 1) * 1_000)
                 for symbol in symbols]
    total_events = events_per_symbol * len(symbols)
    elapsed_seconds = elapsed_ns / 1_000_000_000
    return {
        "benchmark": "synthetic_event_driven_market_core",
        "scope": "GitHub runner Python microbenchmark; not a FadeHost or live-exchange measurement",
        "symbols": list(symbols),
        "symbol_count": len(symbols),
        "events_per_symbol": events_per_symbol,
        "events_accepted": accepted,
        "events_total": total_events,
        "elapsed_ms": round(elapsed_ns / 1_000_000, 3),
        "events_per_second": round(total_events / elapsed_seconds, 2) if elapsed_seconds else None,
        "event_processing_latency_ms": {
            "p50": _percentile(latencies_ns, 0.50),
            "p95": _percentile(latencies_ns, 0.95),
            "p99": _percentile(latencies_ns, 0.99),
        },
        "tracemalloc_current_bytes": current_bytes,
        "tracemalloc_peak_bytes_including_latency_samples": peak_bytes,
        "retained_rolling_events": sum(int(s["trade_count"]) for s in snapshots),
        "finalized_minute_bars": sum(len(features[symbol].closed_bars) for symbol in symbols),
        "scheduler": {
            "coalesced_events": scheduler.coalesced,
            "overflow_drops": scheduler.overflow_drops,
            "followup_evaluations": followups,
            "running_after_benchmark": scheduler.running_count,
            "pending_after_benchmark": len(scheduler),
        },
        "notes": [
            "Synthetic deterministic events; no BingX network access.",
            "Maker flag follows documented BingX semantics; this benchmark tests code path, not predictive value.",
            "tracemalloc excludes some native/runtime allocations and includes the latency sample list.",
            "Runner timing is not representative of the 256 MB FadeHost service.",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--events-per-symbol", type=int, default=1_500)
    parser.add_argument("--symbols", default=",".join(DEFAULT_SYMBOLS))
    parser.add_argument("--output", default="")
    args = parser.parse_args()
    symbols = tuple(item.strip().upper() for item in args.symbols.split(",") if item.strip())
    result = run_benchmark(args.events_per_symbol, symbols)
    rendered = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    print(rendered, end="")
    if args.output:
        target = Path(args.output)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(rendered, encoding="utf-8")


if __name__ == "__main__":
    main()
