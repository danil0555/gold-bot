# Mini App status indicators — 2026-12-22

## Finding
- The top bar's SIM / research badge is a mode label, not a failed live connection. It describes the Mini App's separate research/simulation context. The production Telegram bot's signals are not wired into that research badge.
- The order-book loader intentionally fetches only while the Order Flow tab is active. The global health bar nevertheless treated the lack of a recent snapshot while the tab was closed as stale data. This was a misleading status, not proof that BingX or the Worker was down.

## Change
- Render the SIM badge as an explicitly informational neutral label: "РЕЖИМ SIM · ИССЛЕДОВАНИЕ".
- When Order Flow is closed, show "СТАКАН: ПАУЗА · ВКЛАДКА ЗАКРЫТА" in neutral styling rather than yellow stale warning.
- When Order Flow is open, preserve the existing freshness threshold: no snapshot/loading or age >10 seconds remains a warning; fresh snapshots remain green.
- Diagnostics now also show a neutral paused state for the depth endpoint while the tab is closed.
- Clarify that the working bot's signal feed is not connected to the separate SIM research layer.

## Safety
- Static Mini App only. No main.py, FadeHost service, production database, strategy, risk settings, Worker routing, secrets, or real-trading configuration changed.
- No changes to order-book collection cadence or upstream API requests. The existing 3-second polling remains gated to the active Order Flow tab.
- The UI must not claim that a paused feed is fresh; it labels it paused until the user opens the Order Flow tab.
