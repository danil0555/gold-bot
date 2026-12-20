# Mini App publication checkpoint — 2026-12-20

- PR #208 merged into `research/telegram-mini-app` only; squash merge `d936e4681ad550a917485e7ede1a278799393da0`.
- Exact-head CI on `d158d2c11ec572a104209c6ea53b11d42b938b62`: Mini App read-only API validation and prototype validation both succeeded.
- Includes 14-asset selector, eight intervals (1m/5m/15m/30m/1h/4h/1d/1w), fullscreen chart, and public read-only BingX depth endpoint/UI.
- Publication approval applies only to static Mini App frontend and public market-data Worker. It does not authorize changes to production `main`, FadeHost bot, strategy/risk/DB, private credentials, or real trading.
- This commit intentionally triggers the two publication workflows. Pages publication remains subject to the `github-pages` environment protection. Verify both deployments and live endpoint responses before describing the Mini App as updated/published.
- Current design is read-only. Order-book imbalance is descriptive liquidity context, not a directional probability or trading signal.
