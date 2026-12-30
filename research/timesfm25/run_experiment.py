from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from .data import load_longest_segment
from .evaluate import MODEL_ID, MODEL_REVISION, MODEL_WEIGHTS_SHA256, run_timesfm


def main() -> None:
    parser = argparse.ArgumentParser(description="Offline TimesFM 2.5 GOLD 1m walk-forward experiment")
    parser.add_argument("--data-zip", required=True, help="Path to gold-extended-m1-history.zip")
    parser.add_argument("--output", default="timesfm25-results.json")
    parser.add_argument("--allow-unpinned-data", action="store_true", help="Skip the expected ZIP SHA-256 check")
    parser.add_argument("--max-origins", type=int, default=None, help="Small smoke run; not a publishable evaluation")
    args = parser.parse_args()

    dataset = load_longest_segment(args.data_zip, verify_hash=not args.allow_unpinned_data)
    result = {
        "experiment": "timesfm-2.5-gold-1m-shadow",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "model_checkpoint": MODEL_ID,
        "model_checkpoint_revision": MODEL_REVISION,
        "model_weights_sha256": MODEL_WEIGHTS_SHA256,
        "model_package": "timesfm[torch]==2.0.2",
        "data": {
            "symbol": dataset.symbol,
            "price_type": dataset.price_type,
            "zip_sha256": dataset.zip_sha256,
            "longest_segment_rows": len(dataset.candles),
            "longest_segment_start_ms": dataset.longest_segment_start,
            "longest_segment_end_ms": dataset.longest_segment_end,
            "total_segments_in_archive": dataset.segment_count,
        },
        "protocol": {
            "split": "chronological 80/20; zero-shot model; no tuning on holdout",
            "context_length": 1024,
            "forecast_horizons_minutes": [5, 10],
            "origin_stride_minutes": "equal to horizon; target windows do not overlap within each horizon",
            "first_origin_after_split_minutes": 5,
            "input": "past-only log LAST_PRICE close sequence",
            "execution_claims": False,
            "signal_or_strategy_integration": False,
        },
        "results": run_timesfm(dataset.candles, max_origins=args.max_origins),
    }
    Path(args.output).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": args.output, "data_sha256": dataset.zip_sha256, "results": result["results"]}, indent=2))


if __name__ == "__main__":
    main()
