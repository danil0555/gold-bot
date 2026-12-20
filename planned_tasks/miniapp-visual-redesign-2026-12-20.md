# Gold Bot Mini App — Visual redesign iteration (2026-12-20)

## Why this iteration exists
The first five-workspace shell was functionally accessible but visually weak on iPhone: too many similarly weighted cards, undersized typography, generic text glyphs in navigation, low information hierarchy, and an overly decorative gradient/card treatment. The user's direct feedback was that the app looked childish, unclear, and unattractive. Treat that feedback as a product defect, not a preference to dismiss.

## Reference review
- Kraken Pro's official product material describes a mobile-first advanced trading interface with full charting, indicators, live order books, streaming trades, and market widgets. The design lesson is to group related market data into clear workspaces and make live market state immediately legible. Reference: https://www.kraken.com/gb/pro
- Kraken Pro's mobile app listing highlights charting, timeframes, technical indicators, real-time prices, order book, depth chart, and recent trades. Reference: https://play.google.com/store/apps/details?id=com.kraken.trade
- Do not copy competitor branding or execution controls. Gold Bot remains a read-only research terminal.

## Implemented on this branch
- Rebuilt `miniapp/styles.css` as a coherent mobile-first design system: graphite surfaces, restrained gold accent, semantic green/red, stronger typographic hierarchy, consistent spacing, restrained borders, and clearer grouping.
- Increased small text legibility and improved ticker, market list, chart, depth, strategy metrics, status, and bottom navigation styling.
- Removed the Google Fonts runtime import in favor of a reliable native system font stack for faster and more predictable Telegram iOS WebView rendering.
- Replaced text-symbol navigation glyphs with inline stroke SVG icons; no icon package or third-party runtime added.
- Preserved existing DOM IDs, data attributes, JS behavior, public market API, chart intervals, freshness labels, and read-only safety boundaries.
- No changes to bot strategy, risk, production main.py, database, FadeHost, credentials, or real-order state.

## Validation still required
- Run the existing Mini App prototype validator, read-only API contract tests, and static/security checks on this exact branch head.
- Inspect the final diff for selector regressions and confirm all five tabs still use the same IDs and event hooks.
- Do not publish this design to the public Pages site until the checks pass and it is merged to `research/telegram-mini-app`.
- After publication, the user must verify the visual result inside Telegram on iPhone. Automated checks cannot certify the actual Telegram WebView appearance.

## Next design pass
1. Replace the handcrafted SVG candle chart with a maintained chart library only after checking license, attribution, bundle size, and Telegram iOS compatibility.
2. Add real selected-symbol executed trade flow/CVD with strict reconnect and data-quality handling; do not imply resting depth equals executed flow.
3. Keep Overview focused on a small number of high-value live facts; move detailed diagnostics behind drill-downs.
4. Use only actual bot signals and verified research metrics; no placeholder PnL, fake signal history, or invented probabilities.
