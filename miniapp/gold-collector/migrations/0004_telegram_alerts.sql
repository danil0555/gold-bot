-- GOLD SCALPER server-side forecast history and opt-in Telegram alerts.
-- This schema is separate from the virtual trade ledger and does not activate it.
CREATE TABLE IF NOT EXISTS gold_forecasts (
  forecast_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
  side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  status TEXT NOT NULL CHECK (status IN ('SIGNAL', 'OBSERVATION')),
  status_reason TEXT,
  entry_min REAL NOT NULL CHECK (entry_min > 0),
  entry_max REAL NOT NULL CHECK (entry_max >= entry_min),
  take_profit REAL NOT NULL CHECK (take_profit > 0),
  stop_loss REAL NOT NULL CHECK (stop_loss > 0),
  model_version TEXT NOT NULL,
  score REAL,
  source_m1_open_time INTEGER,
  source_m5_open_time INTEGER,
  source_quote_observed_at INTEGER,
  payload_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_gold_forecasts_created ON gold_forecasts(created_at DESC);

-- Telegram recipients explicitly opt in from the authenticated Mini App.
CREATE TABLE IF NOT EXISTS gold_telegram_subscriptions (
  telegram_user_id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gold_telegram_outbox (
  outbox_id TEXT PRIMARY KEY,
  forecast_id TEXT NOT NULL REFERENCES gold_forecasts(forecast_id),
  telegram_user_id TEXT NOT NULL REFERENCES gold_telegram_subscriptions(telegram_user_id),
  chat_id TEXT NOT NULL,
  message_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENDING', 'SENT', 'RETRY', 'DEAD')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  sent_at INTEGER,
  last_error TEXT,
  UNIQUE (forecast_id, telegram_user_id)
);

CREATE INDEX IF NOT EXISTS idx_gold_telegram_outbox_due
  ON gold_telegram_outbox(status, next_attempt_at, created_at);
