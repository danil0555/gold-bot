import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts.summarize_regime_outcomes import main, summarize


class RegimeOutcomeSummaryTests(unittest.TestCase):
    def test_groups_by_regime_side_symbol_and_preserves_censored_labels(self):
        payload = {"setups": [
            {"symbol":"BTC-USDT","side":"LONG","market_context":{"regime":"trend"},
             "labels":{"60bars":{"status":"labelled","first_tp1_sl_touch":"target_first"},"240bars":{"status":"unavailable"}}},
            {"symbol":"BTC-USDT","side":"LONG","market_context":{"regime":"trend"},
             "labels":{"60bars":{"status":"labelled","first_tp1_sl_touch":"stop_first"},"240bars":{"status":"unavailable"}}},
            {"symbol":"ETH-USDT","side":"SHORT","market_context":{"regime":"range"},
             "labels":{"60bars":{"status":"labelled","first_tp1_sl_touch":"neither_touched"}}},
            {"symbol":"SOL-USDT","side":"SHORT","labels":{}},
        ]}
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"outcomes.json"
            path.write_text(json.dumps(payload),encoding="utf-8")
            result=summarize(path)
        self.assertEqual(result["source_setup_count"],4)
        self.assertEqual(result["regime_context_coverage"],3)
        trend=result["totals_by_regime_side"]["trend:LONG"]
        self.assertEqual(trend["unique_setups"],2)
        self.assertEqual(trend["horizons"]["60bars"]["target_first"],1)
        self.assertEqual(trend["horizons"]["60bars"]["stop_first"],1)
        self.assertEqual(trend["horizons"]["240bars"]["unavailable"],2)
        self.assertEqual(len(result["groups"]),3)

    def test_cli_writes_valid_json_with_trailing_newline(self):
        payload = {"setups": [
            {"symbol": "BTC-USDT", "side": "LONG",
             "market_context": {"regime": "trend"},
             "labels": {"60bars": {"status": "labelled",
                                   "first_tp1_sl_touch": "target_first"}}}
        ]}
        with tempfile.TemporaryDirectory() as tmp:
            input_path = Path(tmp) / "input.json"
            output_path = Path(tmp) / "nested" / "summary.json"
            input_path.write_text(json.dumps(payload), encoding="utf-8")
            argv = ["summarize_regime_outcomes.py", "--input", str(input_path),
                    "--output", str(output_path)]
            stdout = io.StringIO()
            with patch("sys.argv", argv), contextlib.redirect_stdout(stdout):
                self.assertEqual(main(), 0)
            raw = output_path.read_text(encoding="utf-8")
            self.assertTrue(raw.endswith("\\n"))
            decoded = json.loads(raw)
            self.assertEqual(decoded["source_setup_count"], 1)
            self.assertEqual(decoded["groups"][0]["regime"], "trend")
            self.assertIn("REGIME_OUTCOME_SUMMARY_OK", stdout.getvalue())


if __name__ == "__main__":
    unittest.main()
