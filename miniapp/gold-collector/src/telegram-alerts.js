// Authenticated, opt-in Telegram delivery for GOLD SCALPER forecasts.
// No exchange endpoints or order execution are used here.
const MAX_INIT_DATA_AGE_SECONDS = 10 * 60;
const MAX_FUTURE_SKEW_SECONDS = 60;
const MAX_ATTEMPTS = 8;

function safePrice(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "n/a";
}

function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function safeEqualHex(a, b) {
  if (!/^[0-9a-f]{64}$/i.test(a) || !/^[0-9a-f]{64}$/i.test(b)) return false;
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function hmac(keyBytes, message) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}
export async function verifyTelegramInitData(initData, botToken, now = Date.now()) {
  if (typeof initData !== "string" || !initData || initData.length > 8192 ||
      typeof botToken !== "string" || !botToken || !Number.isFinite(now)) return null;
  let params;
  try { params = new URLSearchParams(initData); } catch { return null; }
  const entries = [...params.entries()];
  if (entries.length < 3 || new Set(entries.map(([key]) => key)).size !== entries.length) return null;
  const suppliedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  const userRaw = params.get("user");
  if (!suppliedHash || !Number.isSafeInteger(authDate) || !userRaw ||
      authDate > Math.floor(now / 1000) + MAX_FUTURE_SKEW_SECONDS ||
      Math.floor(now / 1000) - authDate > MAX_INIT_DATA_AGE_SECONDS) return null;
  let user;
  try { user = JSON.parse(userRaw); } catch { return null; }
  if (!user || !Number.isSafeInteger(Number(user.id)) || Number(user.id) <= 0) return null;
  const checkString = entries.filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => key + "=" + value).join("\n");
  // Telegram Bot API: HMAC-SHA256(key="WebAppData", message=botToken).
  const secret = await hmac(new TextEncoder().encode("WebAppData"), botToken);
  const expected = bytesToHex(await hmac(secret, checkString));
  if (!safeEqualHex(suppliedHash, expected)) return null;
  return { userId: String(user.id), username: typeof user.username === "string" ? user.username : null };
}
export async function subscribeTelegramUser(db, userId, now = Date.now()) {
  if (!db || !/^\d{1,20}$/.test(String(userId))) throw new TypeError("invalid_telegram_user");
  await db.prepare(
    "INSERT INTO gold_telegram_subscriptions (telegram_user_id, chat_id, enabled, created_at, updated_at) VALUES (?, ?, 1, ?, ?) ON CONFLICT(telegram_user_id) DO UPDATE SET chat_id = excluded.chat_id, enabled = 1, updated_at = excluded.updated_at"
  ).bind(String(userId), String(userId), now, now).run();
  return { enabled: true };
}
export async function unsubscribeTelegramUser(db, userId, now = Date.now()) {
  if (!db || !/^\d{1,20}$/.test(String(userId))) throw new TypeError("invalid_telegram_user");
  const id = String(userId);
  await db.batch([
    db.prepare("UPDATE gold_telegram_subscriptions SET enabled = 0, updated_at = ? WHERE telegram_user_id = ?")
      .bind(now, id),
    // A user who opts out must not receive alerts already waiting in the queue.
    // DEAD is the existing terminal status; no schema migration is required.
    db.prepare("UPDATE gold_telegram_outbox SET status = 'DEAD', last_error = 'subscription_disabled' WHERE telegram_user_id = ? AND status IN ('PENDING', 'RETRY', 'SENDING')")
      .bind(id)
  ]);
  return { enabled: false };
}
function safePrice(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n.toFixed(2) : "—";
}
export async function enqueueForecastAlert(db, forecast, now = Date.now()) {
  // Only actionable, fully qualified forecasts may generate a push alert.
  // OBSERVATION rows remain available in the Mini App/API but must not create Telegram noise.
  if (!db || !forecast || forecast.status !== "SIGNAL" ||
      !/^gold-\d+$/.test(String(forecast.id)) ||
      !["LONG", "SHORT"].includes(forecast.side) ||
      !Number.isFinite(Number(forecast.expiresAt)) || Number(forecast.expiresAt) <= now) return 0;
  const reference = safePrice(forecast.payload?.referencePrice);
  const signalStatus = forecast.status === "SIGNAL"
    ? "СИГНАЛ · исследовательские фильтры пройдены"
    : "НАБЛЮДЕНИЕ · вход заблокирован: " + String(forecast.statusReason || "условия допуска не выполнены");
  const text = [
    forecast.side === "LONG" ? "🟢 GOLD SCALPER · LONG" : "🔴 GOLD SCALPER · SHORT",
    "⚠️ ПРЕДВАРИТЕЛЬНЫЙ СИГНАЛ · НЕ ВХОДИТЬ БЕЗ ПОВТОРНОЙ ПРОВЕРКИ",
    signalStatus,
    "ID: " + String(forecast.id),
    "Контракт: NCCOGOLD2USD-USDT",
    "Ориентир: " + reference,
    "Входная зона: " + safePrice(forecast.entryMin) + " – " + safePrice(forecast.entryMax),
    "TP: " + safePrice(forecast.takeProfit) + " · SL: " + safePrice(forecast.stopLoss),
    "Горизонт: до " + new Date(Number(forecast.expiresAt)).toISOString(),
    "Модель: " + String(forecast.modelVersion || "unknown"),
    "Bid/Ask перепроверяются непосредственно перед отправкой, но цена может измениться при доставке. Перед входом повторно проверь актуальную котировку в Mini App. Прогноз исследовательский; реальные ордера отключены."
  ].join("\n");
  const result = await db.prepare(
    "INSERT OR IGNORE INTO gold_telegram_outbox (outbox_id, forecast_id, telegram_user_id, chat_id, message_text, status, attempts, next_attempt_at, created_at) SELECT ?, ?, telegram_user_id, chat_id, ?, 'PENDING', 0, ?, ? FROM gold_telegram_subscriptions WHERE enabled = 1"
  ).bind(crypto.randomUUID(), String(forecast.id), text, now, now).run();
  return Number(result?.meta?.changes ?? 0);
}
async function sendTelegram(token, chatId, message) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
      signal: controller.signal
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || body?.ok !== true) {
      const error = new Error("telegram_send_failed");
      error.retryAfter = Number(body?.parameters?.retry_after) || null;
      error.permanent = response.status >= 400 && response.status < 500 && response.status !== 429;
      error.disableSubscription = response.status === 400 || response.status === 403;
      throw error;
    }
    return true;
  } finally { clearTimeout(timeout); }
}
export async function deliverTelegramOutbox(db, token, now = Date.now(), limit = 20, send = sendTelegram, validate = null) {
  if (!db || !token) return { attempted: 0, sent: 0, deferred: true };

  // Forecast expiry is authoritative: a delayed/retried push must never outlive
  // the forecast it refers to. This cleanup uses the existing schema.
  await db.prepare(
    "UPDATE gold_telegram_outbox SET status = 'DEAD', last_error = 'forecast_expired' WHERE status IN ('PENDING', 'RETRY', 'SENDING') AND EXISTS (SELECT 1 FROM gold_forecasts f WHERE f.forecast_id = gold_telegram_outbox.forecast_id AND f.expires_at <= ?)"
  ).bind(now).run();

  const rows = await db.prepare(
    "SELECT o.outbox_id, o.forecast_id, o.telegram_user_id, o.chat_id, o.message_text, o.attempts, f.created_at AS forecast_created_at, f.expires_at AS forecast_expires_at, f.side AS forecast_side, f.status AS forecast_status, f.entry_min, f.entry_max, f.take_profit, f.stop_loss FROM gold_telegram_outbox o JOIN gold_forecasts f ON f.forecast_id = o.forecast_id WHERE o.status IN ('PENDING', 'RETRY', 'SENDING') AND o.next_attempt_at <= ? AND f.expires_at > ? ORDER BY o.created_at LIMIT ?"
  ).bind(now, now, Math.max(1, Math.min(50, Number(limit) || 20))).all();
  let sent = 0, attempted = 0;
  const validationCache = new Map();
  for (const row of rows?.results ?? []) {
    attempted++;
    const attempts = Number(row.attempts) + 1;
    const claim = await db.prepare(
      "UPDATE gold_telegram_outbox SET status = 'SENDING', attempts = ?, next_attempt_at = ? WHERE outbox_id = ? AND status IN ('PENDING', 'RETRY', 'SENDING') AND next_attempt_at <= ? AND EXISTS (SELECT 1 FROM gold_telegram_subscriptions s WHERE s.telegram_user_id = gold_telegram_outbox.telegram_user_id AND s.enabled = 1) AND EXISTS (SELECT 1 FROM gold_forecasts f WHERE f.forecast_id = gold_telegram_outbox.forecast_id AND f.expires_at > ?)"
    ).bind(attempts, now + 60_000, row.outbox_id, now, now).run();
    if (!Number(claim?.meta?.changes ?? 0)) continue;
    if (typeof validate !== "function") {
      await db.prepare("UPDATE gold_telegram_outbox SET status = 'DEAD', last_error = 'entry_validation_unavailable' WHERE outbox_id = ? AND status = 'SENDING' AND attempts = ?")
        .bind(row.outbox_id, attempts).run();
      continue;
    }
    const forecast = {
      forecast_id: row.forecast_id,
      created_at: Number(row.forecast_created_at),
      expires_at: Number(row.forecast_expires_at),
      side: row.forecast_side,
      status: row.forecast_status,
      entry_min: Number(row.entry_min),
      entry_max: Number(row.entry_max),
      take_profit: Number(row.take_profit),
      stop_loss: Number(row.stop_loss)
    };
    let validation = validationCache.get(String(row.forecast_id));
    if (!validation || Date.now() - Number(validation.validatedAt) > 1_500) {
      try { validation = await validate(forecast, Date.now()); }
      catch { validation = { ok: false, retryable: true, reason: "VALIDATOR_ERROR" }; }
      validationCache.set(String(row.forecast_id), validation);
    }
    if (!validation?.ok) {
      const retryable = validation?.retryable === true && attempts < MAX_ATTEMPTS;
      const status = retryable ? "RETRY" : "DEAD";
      const delay = retryable ? 5_000 : 0;
      const reason = String(validation?.reason || "ENTRY_VALIDATION_FAILED").slice(0, 100);
      await db.prepare("UPDATE gold_telegram_outbox SET status = ?, next_attempt_at = ?, last_error = ? WHERE outbox_id = ? AND status = 'SENDING' AND attempts = ?")
        .bind(status, Date.now() + delay, "entry_validation_" + reason, row.outbox_id, attempts).run();
      continue;
    }
    const validationAge = Date.now() - Number(validation.validatedAt);
    if (!Number.isFinite(validationAge) || validationAge < 0 || validationAge > 2_000 ||
        !Number.isFinite(Number(validation.expiresAt)) || Number(validation.expiresAt) <= Date.now()) {
      await db.prepare("UPDATE gold_telegram_outbox SET status = 'DEAD', last_error = 'entry_validation_expired_before_send' WHERE outbox_id = ? AND status = 'SENDING' AND attempts = ?")
        .bind(row.outbox_id, attempts).run();
      continue;
    }
    const checkedMessage = [
      row.message_text,
      "Проверка перед отправкой: Bid " + safePrice(validation.bid) +
        " · Ask " + safePrice(validation.ask) +
        " · спред " + safePrice(validation.spread) +
        " · возраст котировки " + Math.round(validation.quoteAgeMs) + " мс.",
      "⚠️ При доставке цена может измениться. Перед входом повторно проверь сигнал в Mini App."
    ].join("\n\n");
    try {
      await send(token, row.chat_id, checkedMessage);
      await db.prepare("UPDATE gold_telegram_outbox SET status = 'SENT', sent_at = ?, last_error = NULL WHERE outbox_id = ? AND status = 'SENDING' AND attempts = ?")
        .bind(now, row.outbox_id, attempts).run();
      sent++;
    } catch (error) {
      const permanent = error?.permanent === true || attempts >= MAX_ATTEMPTS;
      const delay = error?.retryAfter ? Math.min(3600, error.retryAfter) * 1000 : Math.min(3600_000, 15_000 * (2 ** Math.min(attempts - 1, 8)));
      const status = permanent ? "DEAD" : "RETRY";
      await db.prepare("UPDATE gold_telegram_outbox SET status = ?, next_attempt_at = ?, last_error = ? WHERE outbox_id = ? AND status = 'SENDING' AND attempts = ?")
        .bind(status, now + delay, String(error?.message || "send_failed").slice(0, 120), row.outbox_id, attempts).run();
      if (error?.disableSubscription === true) {
        await db.prepare("UPDATE gold_telegram_subscriptions SET enabled = 0, updated_at = ? WHERE telegram_user_id = ?")
          .bind(now, row.telegram_user_id).run();
      }
    }
  }
  return { attempted, sent, deferred: false };
}
