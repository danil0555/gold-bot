import json
import unittest
from unittest.mock import patch

from scripts.d1_readonly_schema_audit import run_audit, SQL, DATABASE_ID


class FakeResponse:
    def __init__(self, payload):
        self.payload = json.dumps(payload).encode()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self):
        return self.payload


class ReadOnlyD1AuditTests(unittest.TestCase):
    @patch("scripts.d1_readonly_schema_audit.urllib.request.urlopen")
    def test_fixed_select_returns_schema_and_never_writes(self, urlopen):
        urlopen.return_value = FakeResponse({
            "success": True,
            "result": [{
                "success": True,
                "meta": {"rows_read": 3, "rows_written": 0, "duration": 1},
                "results": [{"name": "gold_candles", "type": "table",
                             "sql": "CREATE TABLE gold_candles (symbol TEXT)"}],
            }],
        })
        report = run_audit("a" * 32, DATABASE_ID, "secret-not-printed")
        self.assertEqual(report["table_count"], 1)
        self.assertEqual(report["tables"][0]["name"], "gold_candles")
        self.assertEqual(report["meta"]["rows_written"], 0)
        self.assertTrue(report["safety"]["only_fixed_select"])
        request = urlopen.call_args.args[0]
        self.assertTrue(request.full_url.endswith("/d1/database/" + DATABASE_ID + "/query"))
        self.assertEqual(json.loads(request.data)["sql"], SQL)
        self.assertNotIn("/export", request.full_url)
        self.assertNotIn("secret-not-printed", repr(report))

    @patch("scripts.d1_readonly_schema_audit.urllib.request.urlopen")
    def test_fails_closed_if_api_reports_any_write(self, urlopen):
        urlopen.return_value = FakeResponse({
            "success": True,
            "result": [{
                "success": True,
                "meta": {"rows_read": 1, "rows_written": 1},
                "results": [],
            }],
        })
        with self.assertRaisesRegex(RuntimeError, "written rows"):
            run_audit("a" * 32, DATABASE_ID, "secret")


if __name__ == "__main__":
    unittest.main()
