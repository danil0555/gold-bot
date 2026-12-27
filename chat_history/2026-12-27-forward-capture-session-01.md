# GOLD SCALPER — forward capture session-01 verified

Date: 2026-12-27 09:20 Europe/Moscow
PR #346: https://github.com/danil0555/gold-bot/pull/346
Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`
Capture run: https://github.com/danil0555/gold-bot/actions/runs/52023269484
Job: `160852502951`
Artifact: `17941899542` — `gold-multiasset-forward-capture-session-01`
Capture commit: `1d45dfceefd69acde9919c353a1365b6139df816`

The run that had appeared stuck is now terminal: COMPLETED / SUCCESS. The artifact was downloaded, SHA-256 checked, manifest entries matched, and gzip decompressed successfully.

ZIP SHA-256: `737747e034830cad4002021ec12a778ffc9dce4a5954ad7690aca9d9dcfa1b13`.
Manifest SHA-256: `90dd2016a96ee6ac52257ca33fd8e36c11f09f25c2dca94ecd63c024a8499cc0`.
Summary SHA-256: `7719394c6ff6c84201592b6e54da7dd931ee517b51d23a2d729e4c28dd229a9c`.
Gzipped tape SHA-256: `ce0338dcb78ea908e83ccf86b0e11464fc0fdc07b9e3dc0038d43891bd9ed3a5`.

The session lasted 30m03.012s (2026-12-26 23:14:04.157–23:44:07.341 UTC), stopped by DURATION_REACHED, closed normally (1000), with 360 Ping/Pong pairs and no socket error. All three symbols and all four requested channels were present. Aggregate: 12,089 trades, 7,884 bookTicker, 2,584 depth snapshots, 90 finalized M1 bars. No duplicate or out-of-order trade IDs, no M1 gaps, no invalid trade/book/depth frames. Eleven non-monotonic active-kline updates were rejected; finalized M1 remains gap-free. All depth snapshots had 20x20 levels, but sourceBookTime was null in every sample, so source-book age is unknown.

Session-01 is valid as a technical capture and counts as 1/10. It does not satisfy the episode gate: only 10 raw non-overlapping 10 bps / 5m excursions across the three assets (7 LONG / 3 SHORT), with cross-asset dependence reducing effective independence. Do not replace this quiet/low-event window.

Next: start only session-02, in a different UTC time band. Do not start session-03 until session-02 has completed and its artifact is verified. Keep sessions 08–10 as the final untouched chronological holdout. No production changes or deployment.
