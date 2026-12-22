# Capture quality gate — research checkpoint

Date: 2026-12-22
Branch: `research/capture-quality-gate`
Base code: `research/book-ticker-pilot-4h` at `c0322a91bde80582a6288437addc5108ae61c9dc`

## Implemented
- `scripts/capture_quality_audit.py`: read-only SQLite integrity and completeness audit.
- Produces `GO`, `LIMITED`, or `NO-GO` with per-symbol coverage for BookTicker, minute features, closed REST candles and closed WS candles; validates OHLCV; counts rate-limit events; checks planned capture duration.
- WebSocket and REST candles remain separate. WS absence is reported but does not invalidate a complete REST fallback.
- `scripts/microstructure_event_study.py` now accepts `--candle-source ws|rest`; default remains WS for backward compatibility. The chosen source is tagged in the resulting panel/report and never blended.
- Deterministic tests added for complete capture, short/cancelled capture, missing REST minutes, invalid OHLCV and explicit REST-vs-WS selection.

## Validation
- Initial branch CI #51017047644 passed Python compilation, import safety, the existing deterministic research test suite and EVAA source-audit tests.
- Important: that first workflow invocation did not yet include the new `test_capture_quality_audit.py` file in its explicit pytest list. A dedicated test step has now been added; the next exact-head run must pass it before this branch is considered validated.
- No production code, bot DB, strategy, risk settings, or deployment changed. No real orders.

## Next
1. Confirm the dedicated quality-audit tests pass.
2. Run `capture_quality_audit.py` on the active four-hour artifact after it uploads.
3. If GO/LIMITED, select REST candles explicitly for event study and keep WS analysis separate.
4. Only after artifact review decide if more historical or execution data is required.
