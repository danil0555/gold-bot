"""Dependency-free, read-only Linux process memory diagnostics."""

from pathlib import Path


def read_process_memory_status(status_path: str | Path = "/proc/self/status") -> dict[str, int | str | bool]:
    """Read current and peak resident memory from procfs without extra dependencies.

    Values are returned in KiB. On non-Linux hosts or restricted procfs mounts,
    return an explicit unavailable result rather than raising into the bot.
    """
    try:
        lines = Path(status_path).read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeError):
        return {"available": False, "reason": "procfs_unavailable"}

    values: dict[str, int] = {}
    for line in lines:
        key, separator, remainder = line.partition(":")
        if not separator or key not in {"VmRSS", "VmHWM"}:
            continue
        parts = remainder.strip().split()
        if len(parts) != 2 or parts[1] != "kB":
            continue
        try:
            value = int(parts[0])
        except ValueError:
            continue
        if value < 0:
            continue
        values[key] = value

    if "VmRSS" not in values or "VmHWM" not in values:
        return {"available": False, "reason": "memory_fields_missing"}

    return {
        "available": True,
        "rss_kb": values["VmRSS"],
        "peak_rss_kb": values["VmHWM"],
    }
