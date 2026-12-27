# Planned task — finish multi-market Mini App integration (2026-12-27)

## Priority

Complete integration in the existing Mini App before collecting any additional market data.

## Current implementation

PR #347: https://github.com/danil0555/gold-bot/pull/347  
Branch: `feature/gold-multiasset-miniapp-ui-20261227`  
Base: `research/telegram-mini-app`  
Cloudflare Production branch remains `feature/gold-scalper-module`; do not commit to it or deploy without explicit approval.

GOLD / SOL / SUI / ETH selector is implemented. GOLD-specific contract verification, forecast history and Telegram alerts remain isolated. Crypto uses existing public read-only klines and depth routes; crypto forecasts are deliberately disabled pending independent validation.

## Next steps

1. Wait for exact-head Actions results and fix failures.
2. Keep the dedicated Chromium + mobile WebKit browser smoke test green for GOLD → SOL → SUI → ETH → GOLD, including symbol-specific data and GOLD-only forecast/Telegram/strategy isolation. This test currently passes on code-equivalent head 39c0fc9.
3. Keep the existing 90-day M1 archive and two forward-capture sessions as the current evidence. Do not trigger new capture sessions.
4. After validation, ask the user for explicit approval before merge or Pages publication. Never deploy the Worker, change D1, or touch Production as part of this task.

## Acceptance

- Chromium and mobile WebKit market-switch tests pass.
- Existing Worker tests and static integration contract test pass.
- GOLD behavior remains unchanged when GOLD is selected.
- Crypto displays only public market observations and descriptive analysis, not a purported probability, signal, fill or PnL.
- No production deployment or market-data collection is triggered.
