"""Pure per-symbol market-feed health classification for research/shadow use."""
from __future__ import annotations

from math import isfinite
from typing import Any


def evaluate_feed_health(
    *,
    symbol: str,
    now_ms: int,
    last_exchange_ts_ms: int | None,
    last_receive_ts_ms: int | None,
    stream_epoch: int,
    expected_epoch: int,
    missing_minute_count: int = 0,
    queue_backlog: int = 0,
    maker_flag_coverage: float | None = None,
    reconciliation_status: str = "NOT_CHECKED",
    stale_after_ms: int = 5_000,
    max_queue_backlog: int = 0,
    min_maker_flag_coverage: float = 0.95,
) -> dict[str, Any]:
    """Classify feed quality only; this function never authorizes a trade."""
    key = str(symbol or "").strip().upper()
    if not key:
        raise ValueError("symbol must be non-empty")
    if now_ms <= 0 or stale_after_ms < 0 or max_queue_backlog < 0:
        raise ValueError("invalid time or backlog threshold")
    if missing_minute_count < 0 or queue_backlog < 0:
        raise ValueError("gap and backlog counts must be non-negative")
    if stream_epoch < 0 or expected_epoch < 0:
        raise ValueError("stream epochs must be non-negative")
    reconciliation_status = str(reconciliation_status).upper()
    if not 0 <= min_maker_flag_coverage <= 1:
        raise ValueError("min_maker_flag_coverage must be between 0 and 1")
    if maker_flag_coverage is not None and (
        not isfinite(maker_flag_coverage) or not 0 <= maker_flag_coverage <= 1
    ):
        raise ValueError("maker_flag_coverage must be between 0 and 1")

    reasons: list[str] = []
    exchange_age_ms: int | None = None
    receive_age_ms: int | None = None

    if last_exchange_ts_ms is None or last_receive_ts_ms is None:
        reasons.append("NO_TRADE_DATA")
        status = "NO_DATA"
    else:
        if last_exchange_ts_ms <= 0 or last_receive_ts_ms <= 0:
            raise ValueError("last trade timestamps must be positive")
        exchange_age_ms = int(now_ms - last_exchange_ts_ms)
        receive_age_ms = int(now_ms - last_receive_ts_ms)
        if stream_epoch != expected_epoch:
            reasons.append("STREAM_EPOCH_MISMATCH")
        if exchange_age_ms > stale_after_ms:
            reasons.append("EXCHANGE_TRADE_STALE")
        if receive_age_ms > stale_after_ms:
            reasons.append("RECEIVE_STREAM_STALE")
        if exchange_age_ms < -stale_after_ms or receive_age_ms < -stale_after_ms:
            reasons.append("FUTURE_TIMESTAMP_OR_CLOCK_SKEW")
        if reasons:
            status = "RECONNECTING" if "STREAM_EPOCH_MISMATCH" in reasons else (
                "STALE" if any("STALE" in reason for reason in reasons) else "DEGRADED"
            )
        else:
            status = "HEALTHY"

    if missing_minute_count:
        reasons.append("MISSING_MINUTE_INTERVALS")
    if queue_backlog > max_queue_backlog:
        reasons.append("QUEUE_BACKLOG")
    if maker_flag_coverage is not None and maker_flag_coverage < min_maker_flag_coverage:
        reasons.append("LOW_MAKER_FLAG_COVERAGE")
    if reconciliation_status not in {"NOT_CHECKED", "MATCHED"}:
        reasons.append("REST_WS_RECONCILIATION_" + str(reconciliation_status).upper())

    if status == "HEALTHY" and reasons:
        status = "DEGRADED"

    return {
        "symbol": key,
        "status": status,
        "reasons": reasons,
        "exchange_age_ms": exchange_age_ms,
        "receive_age_ms": receive_age_ms,
        "stream_epoch": int(stream_epoch),
        "expected_epoch": int(expected_epoch),
        "missing_minute_count": int(missing_minute_count),
        "queue_backlog": int(queue_backlog),
        "maker_flag_coverage": maker_flag_coverage,
        "reconciliation_status": reconciliation_status,
        "eligible_for_shadow_observation": status == "HEALTHY",
        "trade_authorization": False,
    }
