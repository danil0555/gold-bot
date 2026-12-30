import json
import tempfile
import unittest
import zipfile
from pathlib import Path

import numpy as np

from research.timesfm25.data import Candle, load_longest_segment
from research.timesfm25.evaluate import error_metrics, evaluate_forecast_arrays, make_origins, naive_forecasts


class DatasetLoaderTests(unittest.TestCase):
    def _archive(self, candles, price_type="LAST_PRICE"):
        raw = {
            "symbol": "NCCOGOLD2USD-USDT",
            "contract": {"symbol": "NCCOGOLD2USD-USDT"},
            "interval": "1m",
            "candlePriceType": price_type,
            "validUniqueClosedRows": len(candles),
            "gapCount": sum(1 for a, b in zip(candles, candles[1:]) if b["openTime"] - a["openTime"] != 60_000),
            "candles": candles,
        }
        handle = tempfile.NamedTemporaryFile(suffix=".zip", delete=False)
        handle.close()
        with zipfile.ZipFile(handle.name, "w") as archive:
            archive.writestr("history.json", json.dumps(raw))
        self.addCleanup(Path(handle.name).unlink, missing_ok=True)
        return handle.name

    def test_selects_longest_contiguous_segment_without_interpolation(self):
        rows = []
        for ts in [0, 60_000, 120_000, 240_000, 300_000, 360_000, 420_000, 480_000]:
            rows.append({"openTime": ts, "open": 10, "high": 11, "low": 9, "close": 10, "volume": 1})
        ds = load_longest_segment(self._archive(rows), verify_hash=False)
        self.assertEqual(len(ds.candles), 5)
        self.assertEqual(ds.segment_count, 2)
        self.assertEqual(ds.longest_segment_start, 240_000)

    def test_rejects_wrong_price_basis(self):
        rows = [{"openTime": 0, "open": 10, "high": 11, "low": 9, "close": 10, "volume": 1}]
        with self.assertRaises(ValueError):
            load_longest_segment(self._archive(rows, price_type="MARK_PRICE"), verify_hash=False)

    def test_rejects_duplicate_timestamps(self):
        row = {"openTime": 0, "open": 10, "high": 11, "low": 9, "close": 10, "volume": 1}
        with self.assertRaises(ValueError):
            load_longest_segment(self._archive([row, row]), verify_hash=False)


class EvaluationTests(unittest.TestCase):
    def test_origins_are_chronological_and_non_overlapping(self):
        self.assertEqual(make_origins(40, 20, 5), [25, 30])
        self.assertEqual(make_origins(40, 20, 10), [25])

    def test_error_metrics(self):
        result = error_metrics([1, 3], [2, 1])
        self.assertEqual(result["samples"], 2)
        self.assertAlmostEqual(result["mae_bps"], 1.5)
        self.assertAlmostEqual(result["rmse_bps"], np.sqrt(2.5))

    def test_drift_uses_only_past_values(self):
        prices = np.log(np.arange(1, 20, dtype=float))
        last, drift = naive_forecasts(prices, 10, 10)
        self.assertAlmostEqual(last, prices[10])
        self.assertAlmostEqual(drift, prices[10] + (prices[10] - prices[5]) * 2)

    def test_quantile_coverage_uses_q10_and_q90(self):
        candles = [Candle(i * 60_000, 100.0 + i, 1.0) for i in range(20)]
        logs = np.log(np.array([c.close for c in candles]))
        origin, horizon = 10, 5
        point = {origin: float(logs[origin + horizon])}
        q = np.array([logs[origin + horizon] - 0.01] + [logs[origin + horizon]] * 8 + [logs[origin + horizon] + 0.01])
        result = evaluate_forecast_arrays(candles, point, {origin: q}, horizon, 8)
        diagnostics = result["quantile_diagnostics"]
        self.assertEqual(diagnostics["q10_q90_interval_coverage"], 1.0)
        self.assertEqual(diagnostics["q10_lower_miss_rate"], 0.0)
        self.assertEqual(diagnostics["q90_upper_miss_rate"], 0.0)
        self.assertEqual(len(result["forecast_samples"]), 1)


if __name__ == "__main__":
    unittest.main()
