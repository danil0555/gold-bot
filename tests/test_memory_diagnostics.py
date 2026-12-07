from scripts.memory_diagnostics import read_process_memory_status


def test_reads_current_and_peak_rss_in_kib(tmp_path):
    status = tmp_path / "status"
    status.write_text(
        "Name:\tpython\nVmPeak:\t300000 kB\nVmRSS:\t123456 kB\nVmHWM:\t145678 kB\n",
        encoding="utf-8",
    )
    assert read_process_memory_status(status) == {
        "available": True,
        "rss_kb": 123456,
        "peak_rss_kb": 145678,
    }


def test_reports_missing_procfs_without_raising(tmp_path):
    result = read_process_memory_status(tmp_path / "missing")
    assert result == {"available": False, "reason": "procfs_unavailable"}


def test_reports_missing_fields_without_fabricating_values(tmp_path):
    status = tmp_path / "status"
    status.write_text("Name:\tpython\nVmRSS:\t123 kB\n", encoding="utf-8")
    assert read_process_memory_status(status) == {
        "available": False,
        "reason": "memory_fields_missing",
    }


def test_ignores_malformed_values(tmp_path):
    status = tmp_path / "status"
    status.write_text("VmRSS:\tunknown kB\nVmHWM:\t100 kB\n", encoding="utf-8")
    assert read_process_memory_status(status) == {
        "available": False,
        "reason": "memory_fields_missing",
    }


def test_rejects_unexpected_units_and_negative_values(tmp_path):
    status = tmp_path / "status"
    status.write_text(
        "VmRSS:\\t123 MB\\nVmHWM:\\t-1 kB\\n",
        encoding="utf-8",
    )
    assert read_process_memory_status(status) == {
        "available": False,
        "reason": "memory_fields_missing",
    }
