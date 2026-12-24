-- GOLD SCALPER Telegram forecast alerts. Separate from the virtual trade ledger.
-- Applying this migration does not enable delivery; the Worker also requires
-- GOLD_TELEGRAM_BOT_TOKEN and users must explicitly subscribe from Telegram.
CREATE TABLE IF NOT EXISTS gold_telegram_subscriptions (
  telegram_user_id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gold_telegram_outbox (
  outbox_id TEXT PRIMARY KEY,
  forecast_id TEXT NOT NULL REFERENCES paper_forecasts(forecast_id),
  telegram_user_id TEXT NOT NULL REFERENCES gold_telegram_subscriptions(telegram_user_id),
  chat_id TEXT NOT NULL,
  message_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'RETRY', 'DEAD')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  sent_at INTEGER,
  last_error TEXT,
  UNIQUE (forecast_id, telegram_user_id)
);

CREATE INDEX IF NOT EXISTS idx_gold_telegram_outbox_due
  ON gold_telegram_outbox(status, next_attempt_at, created_at);
