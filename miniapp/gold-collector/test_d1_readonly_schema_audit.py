import json
import unittest
import tomllib
import tempfile
from pathlib import Path
from unittest.mock import patch

from d1_readonly_schema_audit import DATABASE_ID, SQL, run_audit, compare_expected_tables


class FakeResponse:
    def __init__(self, payload):
        self.payload = json.dumps(payload).encode()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self):
        return self.payload


def payload(rows_written=0):
    return {
        "success": True,
        "result": [{
            "success": True,
            "meta": {"rows_read": 4, "rows_written": rows_written, "duration": 1},
            "results": [
                {"name": "collection_runs", "type": "table", "tbl_name": "collection_runs",
                 "sql": "CREATE TABLE collection_runs (run_id TEXT)"},
                {"name": "gold_candles", "type": "table", "tbl_name": "gold_candles",
                 "sql": "CREATE TABLE gold_candles (symbol TEXT)"},
            ],
        }],
    }


class ReadOnlyD1AuditTests(unittest.TestCase):
    @patch("d1_readonly_schema_audit.urllib.request.urlopen")
    def test_fixed_select_and_zero_write_metric_are_verified(self, urlopen):
        urlopen.return_value = FakeResponse(payload())
        report = run_audit("a" * 32, DATABASE_ID, "read-only-token")
        self.assertEqual(report["schema_object_count"], 2)
        self.assertEqual(report["meta"]["rows_written"], 0)
        self.assertTrue(report["safety"]["rows_written_verified_zero"])
        request = urlopen.call_args.args[0]
        self.assertTrue(request.full_url.endswith("/d1/database/" + DATABASE_ID + "/query"))
        self.assertEqual(json.loads(request.data), {"sql": SQL})
        self.assertEqual(request.get_method(), "POST")
        self.assertNotIn("/export", request.full_url)
        self.assertNotIn("read-only-token", repr(report))

    @patch("d1_readonly_schema_audit.urllib.request.urlopen")
    def test_fails_closed_on_any_reported_write(self, urlopen):
        urlopen.return_value = FakeResponse(payload(rows_written=1))
        with self.assertRaisesRegex(RuntimeError, "written rows"):
            run_audit("a" * 32, DATABASE_ID, "token")

    @patch("d1_readonly_schema_audit.urllib.request.urlopen")
    def test_fails_closed_when_write_metric_is_not_numeric(self, urlopen):
        result = payload()
        result["result"][0]["meta"]["rows_written"] = "0"
        urlopen.return_value = FakeResponse(result)
        with self.assertRaisesRegex(RuntimeError, "written rows"):
            run_audit("a" * 32, DATABASE_ID, "token")

    @patch("d1_readonly_schema_audit.urllib.request.urlopen")
    def test_fails_closed_when_write_metric_is_missing(self, urlopen):
        result = payload()
        del result["result"][0]["meta"]["rows_written"]
        urlopen.return_value = FakeResponse(result)
        with self.assertRaisesRegex(RuntimeError, "omitted rows_written"):
            run_audit("a" * 32, DATABASE_ID, "token")

    @patch("d1_readonly_schema_audit.urllib.request.urlopen")
    def test_rejects_duplicate_or_unexpected_schema_rows(self, urlopen):
        result = payload()
        result["result"][0]["results"].append(result["result"][0]["results"][0])
        urlopen.return_value = FakeResponse(result)
        with self.assertRaisesRegex(RuntimeError, "duplicate schema object"):
            run_audit("a" * 32, DATABASE_ID, "token")


    def test_table_inventory_comparison_detects_missing_and_unexpected_tables(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "0001_init.sql").write_text(
                "CREATE TABLE expected_a (id INTEGER PRIMARY KEY);"
                "CREATE TABLE expected_b (id INTEGER PRIMARY KEY);",
                encoding="utf-8"
            )
            result = compare_expected_tables([
                {"type": "table", "name": "expected_a", "tbl_name": "expected_a", "sql": "CREATE TABLE expected_a (id INTEGER PRIMARY KEY)"},
                {"type": "table", "name": "legacy_extra", "tbl_name": "legacy_extra", "sql": "CREATE TABLE legacy_extra (id INTEGER PRIMARY KEY)"},
            ], root)
        self.assertEqual(result["missing_objects"], ["table:expected_b"])
        self.assertEqual(result["unexpected_objects"], ["table:legacy_extra"])
        self.assertFalse(result["schema_matches"])
        self.assertEqual(result["comparison_level"], "sqlite_schema_objects_and_ddl")
        self.assertEqual(len(result["local_migrations"]), 1)
        self.assertEqual(len(result["local_migrations"][0]["sha256"]), 64)

    def test_table_inventory_match_does_not_claim_column_equivalence(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "0001_init.sql").write_text(
                "CREATE TABLE expected_a (id INTEGER PRIMARY KEY, value TEXT);",
                encoding="utf-8"
            )
            result = compare_expected_tables([{"type": "table", "name": "expected_a", "tbl_name": "expected_a", "sql": "CREATE TABLE expected_a (id INTEGER PRIMARY KEY, value TEXT)"}], root)
        self.assertTrue(result["table_inventory_matches"])
        self.assertIn("whitespace normalization", result["limitation"])

    def test_database_id_matches_isolated_worker_binding(self):
        config = tomllib.loads(Path("wrangler.toml").read_text(encoding="utf-8"))
        self.assertEqual(config["d1_databases"][0]["database_id"], DATABASE_ID)

    @patch("d1_readonly_schema_audit.urllib.request.urlopen")
    def test_fails_closed_when_api_reports_failure(self, urlopen):
        urlopen.return_value = FakeResponse({"success": False, "result": None})
        with self.assertRaisesRegex(RuntimeError, "success=false"):
            run_audit("a" * 32, DATABASE_ID, "token")

    def test_rejects_invalid_identifiers_and_missing_token_before_network(self):
        with self.assertRaisesRegex(ValueError, "account ID"):
            run_audit("bad", DATABASE_ID, "token")
        with self.assertRaisesRegex(ValueError, "read token"):
            run_audit("a" * 32, DATABASE_ID, "")


if __name__ == "__main__":
    unittest.main()

    def test_schema_comparison_detects_column_definition_mismatch(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "0001_init.sql").write_text("CREATE TABLE expected_a (id INTEGER PRIMARY KEY, value TEXT);", encoding="utf-8")
            result = compare_expected_tables([{"type":"table","name":"expected_a","tbl_name":"expected_a","sql":"CREATE TABLE expected_a (id INTEGER PRIMARY KEY, value INTEGER)"}], root)
        self.assertFalse(result["schema_matches"])
        self.assertEqual(result["definition_mismatches"], ["table:expected_a"])

    def test_schema_comparison_detects_missing_index(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "0001_init.sql").write_text("CREATE TABLE expected_a (id INTEGER PRIMARY KEY, value TEXT); CREATE INDEX idx_expected_a_value ON expected_a(value);", encoding="utf-8")
            result = compare_expected_tables([{"type":"table","name":"expected_a","tbl_name":"expected_a","sql":"CREATE TABLE expected_a (id INTEGER PRIMARY KEY, value TEXT)"}], root)
        self.assertEqual(result["missing_objects"], ["index:idx_expected_a_value"])
        self.assertFalse(result["schema_matches"])

    def test_schema_comparison_normalizes_whitespace_and_preserves_literals(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "0001_init.sql").write_text("CREATE TABLE expected_a (label TEXT DEFAULT 'Mixed Case');", encoding="utf-8")
            result = compare_expected_tables([{"type":"table","name":"expected_a","tbl_name":"expected_a","sql":"CREATE   TABLE expected_a (label TEXT DEFAULT 'Mixed Case')"}], root)
        self.assertTrue(result["schema_matches"])
