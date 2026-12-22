# Four-hour BookTicker pilot — quality and event-study report

Date: 2026-12-22 (UTC)
Workflow: https://github.com/danil0555/gold-bot/actions/runs/51013211483
Artifact: `bingx-book-ticker-pilot-4h` (SQLite, 6,688,768 bytes; SHA-256 `88667984e53a09d194929123289c1c4aff1cd8b90d6006be2b173b5128aa0853`)
Branch/head captured: `research/book-ticker-pilot-4h` / `c0322a91bde80582a6288437addc5108ae61c9dc`

## Capture quality

The four-hour collector job completed successfully and the SQLite `PRAGMA integrity_check` returned `ok`. This is not a full GO-quality capture: quality status is LIMITED because SOL BookTicker coverage is below threshold and REST polling was rate-limited.

| Symbol | BookTicker rows | Unique 1s buckets | Coverage | Max observed gap | REST closed 1m candles | Minute features |
|---|---:|---:|---:|---:|---:|---:|
| BTC-USDT | 14,400 | 14,400 | 100% | 1 s | 243 | 240 |
| ETH-USDT | 14,399 | 14,399 | ~100% | 1 s | 243 | 240 |
| SOL-USDT | 9,137 | 9,137 | 63.46% | 6 s | 243 | 240 |

- Planned duration: 14,400 seconds. Quote streams ran across the full window for all symbols, but SOL has frequent missing receive-second buckets (3,331 gaps larger than 1 second).
- REST candles are a separate source: 243 closed candles per symbol, continuous minute sequence, zero invalid OHLCV rows.
- Minute feature rows: 240 per symbol (~99.6% coverage); do not infer missing feature rows are actual zero activity.
- WebSocket 1m candle table: zero rows for all symbols. REST and WS candles must not be silently blended.
- Collector events: 34 BingX REST rate-limit responses (100410); 720 kline-health events; 2 WS connections; 24 subscription acknowledgements.
- REST rate limiting does not explain the SOL BookTicker shortfall directly: BookTicker is a WebSocket stream. The original artifact lacks per-symbol BookTicker receive/reject counters, so the precise cause is not yet established.
- BingX API team's current Swap WebSocket reference documents BookTicker push frequency as 200 ms. The 6-second SOL receive gaps therefore warrant investigation, but the original capture does not prove packet loss; the new per-symbol receive/reject diagnostics will distinguish absent upstream messages from rejected payloads. Reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md.
- The captured run's kline summary shows about 240 timestamp changes per symbol but zero persisted WS candles. The exact captured commit still applied a 2-second close-time grace when the next minute first arrived, which prevented the prior T-only candle from being finalized. That condition has since been removed and the T-only finalization regression is covered by the deterministic tests. The next one-hour capture is intended to verify persisted WS candles.

## Exploratory event study

Ran the existing past-only microstructure event-study logic using **REST candles only** (never mixed with empty WS candle table), joined to minute features and derivative snapshots. Panel: 717 joined rows across BTC/ETH/SOL, one short four-hour sample. Hypotheses were thinned to at most one event per symbol per five minutes. Fixed round-trip cost assumption: 12 bps.

| Event hypothesis | 1m observations / mean net | 5m observations / mean net | 15m observations / mean net |
|---|---:|---:|---:|
| Sell absorption → LONG | 30 / -11.839 bps | 29 / -13.460 bps | 25 / -8.561 bps |
| Buy absorption → SHORT | 32 / -11.542 bps | 32 / -11.793 bps | 31 / -11.396 bps |
| Bid support → LONG | 18 / -14.485 bps | 18 / -13.635 bps | 18 / -15.199 bps |
| OI expansion + sell pressure → SHORT | 10 / -12.338 bps | 10 / -12.124 bps | 9 / -15.419 bps |

All four hypotheses had only **one independent 24-hour time cluster**. Clustered uncertainty is unavailable. These values are exploratory diagnostics under a fixed 12 bps cost assumption, not validated strategy returns or trade recommendations. They do not justify enabling an add-on strategy or changing Strategy B.

## Follow-up engineering

The pilot exposed an instrumentation blind spot: the collector counted rejected BookTicker payloads globally but did not persist per-symbol receive/reject counters. Added to the research branch:
- per-symbol received / accepted / rejected counts;
- rejection reason counts by symbol;
- first and last local receive timestamps;
- maximum gap between consecutive received messages;
- a final `book_ticker_summary` collector event for each symbol.

A deterministic test covers per-symbol accepted/rejected counters and receive-gap tracking. Validation is running on the updated research branch; do not treat it as passed until Actions completes.

## Next controlled capture

After the instrumentation CI passes, repeat a shorter 60–90 minute read-only capture for BTC/ETH/SOL to determine whether SOL messages are absent upstream or rejected by parsing/normalization. Do not spend another four hours until the short diagnostic run explains the SOL gap. Keep REST calls at a conservative shared pace; the 34 rate-limit responses show the current polling plan is too aggressive for the observed BingX limit. The current pilot is useful for data-pipeline diagnostics, not strategy selection.


## Follow-up capture

A one-hour diagnostic workflow has been added on this research branch. The current commit launches it after the Python validation job passes. It uses the updated per-symbol BookTicker diagnostics and the corrected T-only WebSocket candle finalization path. This remains public read-only market-data collection; it does not touch production services or trading.
