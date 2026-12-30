import { getPaperSnapshot } from "./paper-store.js";
import { runPaperCycle, runForecastOnlyCycle } from "./paper-cycle.js";
import { verifyTelegramInitData, subscribeTelegramUser, unsubscribeTelegramUser, deliverTelegramOutbox } from "./telegram-alerts.js";
import { validateForecastForDelivery } from "./execution-freshness.js";

const SYMBOL = "NCCOGOLD2USD-USDT";
const CONTRACTS = "https://open-api.bingx.com/openApi/swap/v2/quote/contracts";
const SCHEDULE = "https://open-api.bingx.com/openApi/swap/v1/quote/tradingSchedule";
const KLINES = "https://open-api.bingx.com/openApi/swap/v3/quote/klines";
const MAX_AGE_MS = 2 * 60 * 60 * 1000;
const INTERVAL_MS = Object.freeze({ "1m": 60_000, "5m": 300_000 });
const MAX_QUOTE_AGE_MS = 15_000;
const COLLECTOR_VERSION = "gold-collector-provenance-v1";
const QUOTE_ENDPOINT = "https://open-api.bingx.com/openApi/swap/v2/quote/bookTicker";
const DEPTH_ENDPOINT = "https://open-api.bingx.com/openApi/swap/v2/quote/depth";

function response(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Accept, Content-Type",
    "Access-Control-Expose-Headers": "Retry-After",
    ...extraHeaders
  } });
}
async function bingx(url, cooldowns = new Map()) {
  const endpointPath = new URL(url).pathname;
  const blockedUntil = Number(cooldowns.get(endpointPath) || 0);
  if (blockedUntil > Date.now()) {
    const remaining = Math.max(1, Math.ceil((blockedUntil - Date.now()) / 1000));
    throw new Error("bingx_cooldown_active endpoint=" + endpointPath +
      " blocked_until=" + blockedUntil + " remaining_seconds=" + remaining);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
    const endpoint = endpointPath;
    const retryAfterHeader = String(res.headers.get("Retry-After") || "").trim();
    const retryAfterNumeric = Number(retryAfterHeader);
    const retryAfterDate = retryAfterHeader && !Number.isFinite(retryAfterNumeric) ? Date.parse(retryAfterHeader) : NaN;
    const retryAfter = retryAfterHeader
      ? (Number.isFinite(retryAfterNumeric) && retryAfterNumeric >= 0
          ? String(retryAfterNumeric)
          : Number.isFinite(retryAfterDate)
            ? String(Math.max(0, Math.ceil((retryAfterDate - Date.now()) / 1000)))
            : retryAfterHeader.replace(/\s+/g, "_").slice(0, 32))
      : "";
    let body = null;
    try { body = await res.json(); } catch { /* retain status/header diagnostics for non-JSON errors */ }
    const message = String(body?.msg || "").replace(/[\r\n]+/g, " ").slice(0, 120);
    if (!res.ok) {
      throw new Error([
        "bingx_http_" + res.status + "_code_" + String(body?.code ?? "missing"),
        "endpoint=" + endpoint,
        retryAfter ? "retry_after=" + retryAfter : "",
        message ? "msg=" + message : ""
      ].filter(Boolean).join(" "));
    }
    if (String(body?.code) !== "0") {
      throw new Error([
        "bingx_code_" + String(body?.code ?? "missing"),
        "endpoint=" + endpoint,
        retryAfter ? "retry_after=" + retryAfter : "",
        message ? "msg=" + message : ""
      ].filter(Boolean).join(" "));
    }
    return body.data;
  } finally { clearTimeout(timeout); }
}
function parseCandle(row, interval, now) {
  const intervalMs = INTERVAL_MS[interval];
  if (!intervalMs) return null;
  const time = Number(row.time ?? row.t);
  const open = Number(row.open ?? row.o), high = Number(row.high ?? row.h);
  const low = Number(row.low ?? row.l), close = Number(row.close ?? row.c);
  const volume = Number(row.volume ?? row.v);
  if (![time, open, high, low, close, volume].every(Number.isFinite)) return null;
  if (time <= 0 || time > now + 5000 || now - time > MAX_AGE_MS) return null;
  if (time % intervalMs !== 0 || time + intervalMs > now) return null;
  if (open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0) return null;
  if (high < Math.max(open, close, low) || low > Math.min(open, close, high)) return null;
  return { symbol: SYMBOL, interval, open_time: Math.trunc(time), open, high, low, close, volume };
}
function parseQuote(row, now) {
  if (!row || row.symbol !== SYMBOL) return null;
  const time = Number(row.time ?? row.T);
  const bid = Number(row.bidPrice ?? row.bid_price), ask = Number(row.askPrice ?? row.ask_price);
  const bidQty = Number(row.bidQty ?? row.bid_qty), askQty = Number(row.askQty ?? row.ask_qty);
  if (![time, bid, ask, bidQty, askQty].every(Number.isFinite)) return null;
  if (time <= 0 || time > now + 5000 || now - time > MAX_QUOTE_AGE_MS) return null;
  if (bid <= 0 || ask < bid || bidQty <= 0 || askQty <= 0) return null;
  return { symbol: SYMBOL, observed_at: Math.trunc(time), bid, ask, bid_qty: bidQty, ask_qty: askQty };
}
export function parseDepthSnapshot(data, now, requestStartedAt, responseReceivedAt) {
  const exchangeTime = Number(data?.T);
  const normalize = (levels, side) => {
    if (!Array.isArray(levels) || !levels.length || levels.length > 20) return null;
    const parsed = [];
    for (const level of levels) {
      if (!Array.isArray(level) || level.length < 2) return null;
      const price = Number(level[0]), quantity = Number(level[1]);
      if (!Number.isFinite(price) || !Number.isFinite(quantity) || price <= 0 || quantity <= 0) return null;
      parsed.push([price, quantity]);
    }
    for (let i = 1; i < parsed.length; i++) {
      if (side === "bids" ? parsed[i - 1][0] < parsed[i][0] : parsed[i - 1][0] > parsed[i][0]) return null;
    }
    return parsed;
  };
  const bids = normalize(data?.bids, "bids"), asks = normalize(data?.asks, "asks");
  if (!bids || !asks || !Number.isSafeInteger(exchangeTime) || exchangeTime <= 0 ||
      exchangeTime > now + 5_000 || now - exchangeTime > MAX_QUOTE_AGE_MS ||
      bids[0][0] >= asks[0][0] || !Number.isSafeInteger(requestStartedAt) ||
      !Number.isSafeInteger(responseReceivedAt) || responseReceivedAt < requestStartedAt) return null;
  return { exchangeTime, capturedAt: responseReceivedAt, requestStartedAt, responseReceivedAt,
    levelCount: Math.min(bids.length, asks.length), bids, asks };
}
async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function parseContractSpecs(contract, collectedAt) {
  if (!contract || contract.symbol !== SYMBOL) return null;
  const contractSize = Number(contract.size);
  const quantityPrecision = Number(contract.quantityPrecision);
  const pricePrecision = Number(contract.pricePrecision);
  const minQuantity = Number(contract.tradeMinQuantity);
  const minNotionalUsdt = Number(contract.tradeMinUSDT);
  const makerFeeRate = contract.makerFeeRate == null ? null : Number(contract.makerFeeRate);
  const takerFeeRate = contract.takerFeeRate == null ? null : Number(contract.takerFeeRate);
  if (![contractSize, quantityPrecision, pricePrecision, minQuantity, minNotionalUsdt].every(Number.isFinite)) return null;
  if (contractSize <= 0 || !Number.isInteger(quantityPrecision) || quantityPrecision < 0 || quantityPrecision > 12 ||
      !Number.isInteger(pricePrecision) || pricePrecision < 0 || pricePrecision > 12 ||
      minQuantity <= 0 || minNotionalUsdt <= 0) return null;
  if ((makerFeeRate !== null && (!Number.isFinite(makerFeeRate) || makerFeeRate < 0)) ||
      (takerFeeRate !== null && (!Number.isFinite(takerFeeRate) || takerFeeRate < 0))) return null;
  return {
    symbol: SYMBOL,
    contract_size: contractSize,
    quantity_precision: quantityPrecision,
    price_precision: pricePrecision,
    maker_fee_rate: makerFeeRate,
    taker_fee_rate: takerFeeRate,
    min_quantity: minQuantity,
    min_notional_usdt: minNotionalUsdt,
    collected_at: collectedAt
  };
}
function parseMarkPriceRow(row, now, allowForming = false) {
  const time = Number(row?.openTime ?? row?.open_time);
  const open = Number(row?.open), high = Number(row?.high);
  const low = Number(row?.low), close = Number(row?.close);
  const volume = row?.volume == null ? 0 : Number(row.volume);
  if (![time, open, high, low, close, volume].every(Number.isFinite)) return null;
  if (!Number.isSafeInteger(time) || time <= 0 || time > now + 5000 ||
      time % 60_000 !== 0 || (!allowForming && time + 60_000 > now)) return null;
  if ([open, high, low, close].some(value => value <= 0) || volume < 0 ||
      high < Math.max(open, close, low) || low > Math.min(open, close, high)) return null;
  const closeTime = row?.closeTime == null ? null : Number(row.closeTime);
  if (closeTime !== null && (!Number.isSafeInteger(closeTime) || closeTime < time || closeTime >= time + 60_000)) return null;
  return { symbol: SYMBOL, interval: "1m", open_time: time, open, high, low, close, volume };
}
export function parseMarkPriceCandle(row, now) {
  return parseMarkPriceRow(row, now, false);
}
export function parseMarkPriceWindow(data, now) {
  if (!Array.isArray(data) || data.length < 2 || !Number.isFinite(now)) return null;
  const ordered = [...data].sort((a,b) => Number(a?.openTime ?? a?.open_time) - Number(b?.openTime ?? b?.open_time));
  const result = [];
  let previous = null;
  for (let i=0;i<ordered.length;i++) {
    const row = ordered[i];
    const time = Number(row?.openTime ?? row?.open_time);
    if (!Number.isSafeInteger(time) || time <= 0 || time % 60_000 !== 0 ||
        (previous !== null && time - previous !== 60_000)) return null;
    previous = time;
    const candle = parseMarkPriceRow(row, now, i === ordered.length - 1);
    if (!candle) return null;
    if (time + 60_000 <= now) result.push(candle);
    else if (i !== ordered.length - 1) return null;
  }
  return result.length >= 2 ? result : null;
}
function parseCandleWindow(data, interval, now) {
  const step = INTERVAL_MS[interval];
  if (!step || !Array.isArray(data) || data.length < 2) return null;
  const ordered = [...data].sort((a, b) => Number(a?.time ?? a?.t) - Number(b?.time ?? b?.t));
  const candles = [];
  let previousTime = null;
  for (let i = 0; i < ordered.length; i++) {
    const row = ordered[i];
    const time = Number(row?.time ?? row?.t);
    if (!Number.isFinite(time) || time <= 0 || time % step !== 0) return null;
    if (previousTime !== null && time - previousTime !== step) return null;
    previousTime = time;
    const candle = parseCandle(row, interval, now);
    if (candle) {
      candles.push(candle);
      continue;
    }
    const isNewestForming = i === data.length - 1 && time <= now + 5000 && time + step > now;
    if (!isNewestForming || !parseCandle(row, interval, now + step + 1)) return null;
  }
  return candles.length >= 2 ? candles : null;
}
async function collect(env, startedAt = Date.now(), runId = crypto.randomUUID()) {
  if (!env.GOLD_RESEARCH_DB) throw new Error("d1_binding_missing");
  const now = Date.now();
  const cooldownRows = await env.GOLD_RESEARCH_DB.prepare(
    "SELECT endpoint, blocked_until FROM gold_endpoint_cooldowns WHERE blocked_until > ? ORDER BY blocked_until DESC"
  ).bind(now).all();
  const cooldowns = new Map((cooldownRows?.results ?? []).map(row => [row.endpoint, Number(row.blocked_until)]));
  if (cooldowns.size) {
    const [endpoint, blockedUntil] = cooldowns.entries().next().value;
    const remaining = Math.max(1, Math.ceil((blockedUntil - now) / 1000));
    throw new Error("bingx_cooldown_active endpoint=" + endpoint +
      " blocked_until=" + blockedUntil + " remaining_seconds=" + remaining);
  }
  const contractData = await bingx(CONTRACTS + "?symbol=" + encodeURIComponent(SYMBOL), cooldowns);
  const contractCapturedAt = Date.now();
  const contracts = Array.isArray(contractData) ? contractData : [contractData];
  const contract = contracts.find(x => x && x.symbol === SYMBOL);
  if (!contract || Number(contract.status) !== 1) throw new Error("gold_contract_not_active");
  const contractSpecs = parseContractSpecs(contract, contractCapturedAt);
  if (!contractSpecs) throw new Error("invalid_contract_specs");
  const scheduleData = await bingx(SCHEDULE + "?symbol=" + encodeURIComponent(SYMBOL), cooldowns);
  const schedules = Array.isArray(scheduleData) ? scheduleData : [scheduleData];
  const schedule = schedules.find(x => x && x.symbol === SYMBOL);
  if (!schedule || String(schedule.marketStatus).toLowerCase() !== "open") throw new Error("gold_market_not_open");
  const quotePayload = await bingx(QUOTE_ENDPOINT + "?symbol=" + encodeURIComponent(SYMBOL), cooldowns);
  const quoteCollectedAt = Date.now();
  const quoteRows = Array.isArray(quotePayload) ? quotePayload : [quotePayload?.book_ticker ?? quotePayload];
  const quote = parseQuote(quoteRows.find(x => x && x.symbol === SYMBOL), quoteCollectedAt);
  if (!quote) throw new Error("invalid_or_stale_book_ticker");
  const depthRequestStartedAt = Date.now();
  const depthData = await bingx(DEPTH_ENDPOINT + "?symbol=" + encodeURIComponent(SYMBOL) + "&limit=20", cooldowns);
  const depthResponseReceivedAt = Date.now();
  const depth = parseDepthSnapshot(depthData, depthResponseReceivedAt, depthRequestStartedAt, depthResponseReceivedAt);
  if (!depth) throw new Error("invalid_or_stale_order_book_depth");
  const bidsJson = JSON.stringify(depth.bids);
  const asksJson = JSON.stringify(depth.asks);
  const depthPayloadHash = await sha256Hex(bidsJson + "\\n" + asksJson);
  const intervals = ["1m", "5m"];
  const captures = [];
  for (const interval of intervals) {
    const limit = interval === "1m" ? 10 : 4;
    const data = await bingx(KLINES + "?symbol=" + encodeURIComponent(SYMBOL) + "&interval=" + interval + "&limit=" + limit, cooldowns);
    if (!Array.isArray(data) || data.length < 3) throw new Error("invalid_klines_payload_" + interval);
    const capturedAt = Date.now();
    const parsed = parseCandleWindow(data, interval, capturedAt);
    if (!parsed) throw new Error("incomplete_or_gapped_candles_" + interval);
    // Keep the full validated window in gold_candles for forecasting, but attach
    // provenance only to the newest closed candle in this response. Older rows
    // overlap heavily between one-minute Cron runs; recording them repeatedly
    // would consume the D1 Free daily write allowance without adding new bars.
    const provenanceRows = parsed.slice(-1);
    captures.push({ dataset: interval === "1m" ? "candlesM1" : "candlesM5",
      endpoint: KLINES, capturedAt, rows: parsed, provenanceRows,
      firstEventAt: provenanceRows[0].open_time,
      lastEventAt: provenanceRows[provenanceRows.length - 1].open_time });
  }
  const rows = captures.flatMap(x => x.rows);
  const statements = [env.GOLD_RESEARCH_DB.prepare(
    "INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen, error) VALUES (?, ?, ?, ?, ?, ?, NULL)"
  ).bind(runId, startedAt, Date.now(), "success", rows.length, 1)];
  statements.push(...rows.map(c => env.GOLD_RESEARCH_DB.prepare(
    "INSERT OR IGNORE INTO gold_candles (symbol, interval, open_time, open, high, low, close, volume, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(c.symbol, c.interval, c.open_time, c.open, c.high, c.low, c.close, c.volume, now)));
  if (contractSpecs) {
    statements.push(env.GOLD_RESEARCH_DB.prepare(
      "INSERT INTO contract_specs (symbol, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(symbol) DO UPDATE SET contract_size = excluded.contract_size, quantity_precision = excluded.quantity_precision, price_precision = excluded.price_precision, maker_fee_rate = excluded.maker_fee_rate, taker_fee_rate = excluded.taker_fee_rate, min_quantity = excluded.min_quantity, min_notional_usdt = excluded.min_notional_usdt, collected_at = excluded.collected_at"
    ).bind(contractSpecs.symbol, contractSpecs.contract_size, contractSpecs.quantity_precision,
      contractSpecs.price_precision, contractSpecs.maker_fee_rate, contractSpecs.taker_fee_rate,
      contractSpecs.min_quantity, contractSpecs.min_notional_usdt, contractSpecs.collected_at));
  }
  statements.push(env.GOLD_RESEARCH_DB.prepare(
    "INSERT OR IGNORE INTO gold_quotes (symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(quote.symbol, quote.observed_at, quote.bid, quote.ask, quote.bid_qty, quote.ask_qty, quoteCollectedAt));
  statements.push(env.GOLD_RESEARCH_DB.prepare(
    "INSERT OR IGNORE INTO gold_depth_snapshots (snapshot_id, run_id, symbol, endpoint, exchange_time, captured_at, request_started_at, response_received_at, level_count, bids_json, asks_json, payload_sha256, collector_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(runId + ":depth", runId, SYMBOL, DEPTH_ENDPOINT, depth.exchangeTime, depth.capturedAt,
    depth.requestStartedAt, depth.responseReceivedAt, depth.levelCount, bidsJson, asksJson,
    depthPayloadHash, COLLECTOR_VERSION));

  const quoteCapture = { dataset: "quotes", endpoint: QUOTE_ENDPOINT, capturedAt: quoteCollectedAt,
    rows: [quote], firstEventAt: quote.observed_at, lastEventAt: quote.observed_at };
  const contractCapture = { dataset: "contractSpecs", endpoint: CONTRACTS, capturedAt: contractCapturedAt,
    rows: [contractSpecs], firstEventAt: contractSpecs.collected_at, lastEventAt: contractSpecs.collected_at };
  const allCaptures = [...captures, quoteCapture, contractCapture];
  for (const capture of allCaptures) {
    const captureId = runId + ":" + capture.dataset;
    statements.push(env.GOLD_RESEARCH_DB.prepare(
      "INSERT INTO gold_capture_provenance (capture_id, run_id, dataset, source, endpoint, symbol, price_basis, captured_at, collector_version, row_count, first_event_at, last_event_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(captureId, runId, capture.dataset, "bingx_public_rest", capture.endpoint, SYMBOL,
      capture.dataset.startsWith("candles") ? "LAST_PRICE" : null, capture.capturedAt,
      COLLECTOR_VERSION, (capture.provenanceRows ?? capture.rows).length, capture.firstEventAt, capture.lastEventAt));
    if (capture.dataset === "candlesM1" || capture.dataset === "candlesM5") {
      for (const candle of (capture.provenanceRows ?? capture.rows)) statements.push(env.GOLD_RESEARCH_DB.prepare(
        "INSERT INTO gold_candle_capture_rows (capture_id, symbol, interval, open_time) VALUES (?, ?, ?, ?)"
      ).bind(captureId, candle.symbol, candle.interval, candle.open_time));
    } else if (capture.dataset === "quotes") {
      for (const row of capture.rows) statements.push(env.GOLD_RESEARCH_DB.prepare(
        "INSERT INTO gold_quote_capture_rows (capture_id, symbol, observed_at) VALUES (?, ?, ?)"
      ).bind(captureId, row.symbol, row.observed_at));
    } else if (capture.dataset === "contractSpecs") {
      for (const row of capture.rows) statements.push(env.GOLD_RESEARCH_DB.prepare(
        "INSERT INTO gold_contract_specs_history (capture_id, symbol, collected_at, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(captureId, row.symbol, row.collected_at, row.contract_size, row.quantity_precision,
        row.price_precision, row.maker_fee_rate, row.taker_fee_rate, row.min_quantity, row.min_notional_usdt));
    }
  }
  await env.GOLD_RESEARCH_DB.batch(statements);
  return { status: "success", run_id: runId, symbol: SYMBOL, candles_seen: rows.length, quotes_seen: 1, depth_snapshots_seen: 1, contract_specs_seen: 1, capture_count: allCaptures.length, collected_at: new Date(now).toISOString() };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      "Access-Control-Max-Age": "600"
    } });
    if (request.method !== "GET" && request.method !== "POST") return response({ error: "method_not_allowed" }, 405);
    if (url.pathname === "/health") {
      return response({ service: "gold-scalper-shadow-collector", mode: "scheduled-read-only-forecast", symbol: SYMBOL, paper_engine_enabled: env?.GOLD_PAPER_ENGINE_ENABLED === "true", telegram_delivery_configured: Boolean(env?.GOLD_TELEGRAM_BOT_TOKEN), writes: "separate D1 research database only" });
    }

    if (url.pathname === "/api/telegram/subscribe" || url.pathname === "/api/telegram/unsubscribe") {
      if (request.method !== "POST") return response({ error: "method_not_allowed" }, 405);
      if (!env.GOLD_RESEARCH_DB || !env.GOLD_TELEGRAM_BOT_TOKEN) {
        return response({ error: "telegram_delivery_not_configured" }, 503);
      }
      let body;
      try {
        const raw = await request.text();
        if (raw.length > 10000) return response({ error: "request_too_large" }, 413);
        body = JSON.parse(raw);
      } catch { return response({ error: "invalid_json" }, 400); }
      const identity = await verifyTelegramInitData(body?.initData, env.GOLD_TELEGRAM_BOT_TOKEN);
      if (!identity) return response({ error: "invalid_or_expired_telegram_init_data" }, 401);
      try {
        const result = url.pathname.endsWith("/subscribe")
          ? await subscribeTelegramUser(env.GOLD_RESEARCH_DB, identity.userId)
          : await unsubscribeTelegramUser(env.GOLD_RESEARCH_DB, identity.userId);
        return response({ ok: true, ...result });
      } catch {
        return response({ error: "telegram_subscription_unavailable" }, 503);
      }
    }
    if (url.pathname === "/api/entry-check") {
      if (request.method !== "POST") return response({ error: "method_not_allowed" }, 405);
      if (!env.GOLD_RESEARCH_DB) return response({ error: "d1_binding_missing" }, 503);
      if (!env.GOLD_TELEGRAM_BOT_TOKEN) return response({ error: "telegram_auth_not_configured" }, 503);
      if (!env.ENTRY_CHECK_USER_LIMITER || !env.ENTRY_CHECK_LOCATION_LIMITER) {
        return response({ error: "entry_check_rate_limit_not_configured" }, 503);
      }
      let body;
      try {
        const raw = await request.text();
        if (raw.length > 10_000) return response({ error: "request_too_large" }, 413);
        body = JSON.parse(raw);
      } catch { return response({ error: "invalid_json" }, 400); }
      const identity = await verifyTelegramInitData(body?.initData, env.GOLD_TELEGRAM_BOT_TOKEN);
      if (!identity) return response({ error: "invalid_or_expired_telegram_init_data" }, 401);
      let userLimit, locationLimit;
      try {
        userLimit = await env.ENTRY_CHECK_USER_LIMITER.limit({ key: identity.userId });
        if (!userLimit?.success) {
          return response({ error: "entry_check_rate_limited", retry_after_seconds: 10 }, 429, { "Retry-After": "10" });
        }
        locationLimit = await env.ENTRY_CHECK_LOCATION_LIMITER.limit({ key: "gold-entry-check-location" });
        if (!locationLimit?.success) {
          return response({ error: "entry_check_capacity_limited", retry_after_seconds: 10 }, 429, { "Retry-After": "10" });
        }
      } catch {
        return response({ error: "entry_check_rate_limit_unavailable" }, 503);
      }
      const forecastId = String(body?.forecastId || "").trim();
      if (!forecastId || forecastId.length > 160) return response({ error: "invalid_forecast_id" }, 400);
      const notionalUsdt = body?.notionalUsdt == null ? null : Number(body.notionalUsdt);
      if (notionalUsdt !== null && (!Number.isFinite(notionalUsdt) || notionalUsdt < 2 || notionalUsdt > 5_000)) {
        return response({ ok: false, state: "NO_ENTRY", reason: "INVALID_POSITION_NOTIONAL", retryable: false }, 400);
      }
      try {
        const forecast = await env.GOLD_RESEARCH_DB.prepare(
          "SELECT forecast_id, created_at, expires_at, side, status, entry_min, entry_max, take_profit, stop_loss FROM gold_forecasts WHERE forecast_id = ? LIMIT 1"
        ).bind(forecastId).first();
        if (!forecast) return response({ ok: false, state: "NO_ENTRY", reason: "FORECAST_NOT_FOUND", retryable: false }, 404);
        const result = await validateForecastForDelivery(env.GOLD_RESEARCH_DB, forecast, Date.now(), fetch, notionalUsdt);
        return response(result);
      } catch {
        return response({ ok: false, state: "NO_ENTRY", reason: "ENTRY_CHECK_UNAVAILABLE", retryable: true }, 503);
      }
    }
    if (url.pathname === "/api/forecasts") {
      if (request.method !== "GET") return response({ error: "method_not_allowed" }, 405);
      if (!env.GOLD_RESEARCH_DB) return response({ error: "d1_binding_missing" }, 503);
      try {
        const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit")) || 20));
        const offset = Math.max(0, Math.min(100_000, Number(url.searchParams.get("offset")) || 0));
        const [result, totalRow, outcomeRows] = await Promise.all([
          env.GOLD_RESEARCH_DB.prepare(
            "SELECT forecast_id, created_at, expires_at, side, status, status_reason, entry_min, entry_max, take_profit, stop_loss, model_version, score, source_m1_open_time, source_m5_open_time, source_quote_observed_at, outcome_status, outcome_at, outcome_price, outcome_candle_open_time, outcome_reason, payload_json FROM gold_forecasts ORDER BY created_at DESC, forecast_id DESC LIMIT ? OFFSET ?"
          ).bind(limit, offset).all(),
          env.GOLD_RESEARCH_DB.prepare("SELECT COUNT(*) AS total FROM gold_forecasts").first(),
          env.GOLD_RESEARCH_DB.prepare("SELECT status, outcome_status, COUNT(*) AS count FROM gold_forecasts GROUP BY status, outcome_status").all()
        ]);
        const items = result?.results ?? [];
        const total = Number(totalRow?.total ?? 0);
        const signalOutcomeSummary = {};
        const observationOutcomeSummary = {};
        for (const row of outcomeRows?.results ?? []) {
          const target = row.status === "SIGNAL" ? signalOutcomeSummary : observationOutcomeSummary;
          target[row.outcome_status] = Number(row.count);
        }
        return response({
          symbol: SYMBOL, items, total, offset, limit,
          signal_outcome_summary: signalOutcomeSummary,
          observation_outcome_summary: observationOutcomeSummary,
          has_more: offset + items.length < total,
          next_offset: offset + items.length < total ? offset + items.length : null
        });
      } catch (error) {
        // Keep the public response generic; emit only bounded diagnostic metadata
        // so an operator can distinguish schema/query failures from transient D1 errors.
        console.error("gold_forecast_history_unavailable", {
          name: String(error?.name || "Error").slice(0, 80),
          message: String(error?.message || "unknown").slice(0, 240)
        });
        return response({ error: "forecast_history_unavailable" }, 503);
      }
    }
    if (url.pathname === "/api/paper/state") {
      // The optional virtual ledger schema is deliberately excluded from the
      // notification-only migration set. Do not expose a broken route while
      // the paper engine remains disabled.
      if (env.GOLD_PAPER_ENGINE_ENABLED !== "true") {
        return response({ error: "paper_engine_disabled" }, 404);
      }
      if (!env.GOLD_RESEARCH_DB) return response({ error: "d1_binding_missing" }, 503);
      try {
        const forecastLimit = Math.max(1, Math.min(100, Number(url.searchParams.get("forecasts")) || 30));
        const tradeLimit = Math.max(1, Math.min(100, Number(url.searchParams.get("trades")) || 30));
        return response(await getPaperSnapshot(env.GOLD_RESEARCH_DB, { forecastLimit, tradeLimit }));
      } catch (error) {
        return response({ error: "paper_state_unavailable", detail: String(error?.message || "unknown").slice(0, 120) }, 503);
      }
    }
    return response({ error: "not_found" }, 404);
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(runScheduledCycle(env));
  }
};

function parseBingxCooldown(error, now = Date.now()) {
  const message = String(error?.message || error || "");
  if (!/bingx_(?:code_100410|http_429)/.test(message) || !/100410/.test(message)) return null;
  const endpoint = message.match(/endpoint=(\/[^\s]+)/)?.[1];
  if (!endpoint) return null;
  let delayMs = 300_000; // BingX documents a 300-second endpoint cooldown for 100410.
  const retryAfter = message.match(/retry_after=([^\s]+)/)?.[1];
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0 && seconds <= 86_400) delayMs = seconds * 1000;
    else {
      const dateMs = Date.parse(retryAfter);
      if (Number.isFinite(dateMs) && dateMs > now) delayMs = dateMs - now;
    }
  }
  const absolute = message.match(/(?:retry after|until)\s+(\d{13})/i)?.[1];
  if (absolute && Number(absolute) > now) delayMs = Number(absolute) - now;
  const inSeconds = message.match(/\bin\s+(\d+)s\b/i)?.[1];
  const retryAfterSecondsInMessage = message.match(/retry after\s+(\d+)\s*(?:seconds?|s)\b/i)?.[1];
  if (inSeconds) delayMs = Number(inSeconds) * 1000;
  else if (retryAfterSecondsInMessage) delayMs = Number(retryAfterSecondsInMessage) * 1000;
  delayMs = Math.max(1_000, Math.min(86_400_000, delayMs));
  return { endpoint, blockedUntil: now + delayMs, retryAfterSeconds: Math.ceil(delayMs / 1000),
    message: message.replace(/[\r\n]+/g, " ").slice(0, 120) };
}

export async function runScheduledCycle(env, started = Date.now(), collectFn = collect, paperCycleFn = runPaperCycle, forecastCycleFn = runForecastOnlyCycle) {
  const runId = crypto.randomUUID();
  try {
    await collectFn(env, started, runId);
  } catch (error) {
    if (env.GOLD_RESEARCH_DB) {
      try {
        const errorText = String(error?.message || "unknown").slice(0, 200);
        const failureStatement = env.GOLD_RESEARCH_DB.prepare(
          "INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen, error) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(runId, started, Date.now(), "error", 0, 0, errorText);
        const cooldown = parseBingxCooldown(error);
        if (cooldown) {
          const cooldownStatement = env.GOLD_RESEARCH_DB.prepare(
            "INSERT INTO gold_endpoint_cooldowns (endpoint, blocked_until, error_code, retry_after_seconds, message, updated_at) VALUES (?, ?, '100410', ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET blocked_until = MAX(gold_endpoint_cooldowns.blocked_until, excluded.blocked_until), error_code = excluded.error_code, retry_after_seconds = excluded.retry_after_seconds, message = excluded.message, updated_at = excluded.updated_at"
          ).bind(cooldown.endpoint, cooldown.blockedUntil, cooldown.retryAfterSeconds,
            cooldown.message, Date.now());
          await env.GOLD_RESEARCH_DB.batch([failureStatement, cooldownStatement]);
        } else {
          await failureStatement.run();
        }
      } catch (logError) {
        console.error("gold_collection_error_log_failed", String(logError?.message || "unknown").slice(0, 200));
      }
    }
    console.error("gold_collection_error", String(error?.message || "unknown").slice(0, 200));
  }

  // Forecast generation and Telegram delivery are independent from virtual
  // trade execution. The paper engine remains opt-in and disabled by default.
  if (env.GOLD_RESEARCH_DB) {
    try {
      await forecastCycleFn(env.GOLD_RESEARCH_DB, Date.now(), runId);
    } catch (error) {
      console.error("gold_forecast_cycle_error", String(error?.message || "unknown").slice(0, 200));
    }
    if (env.GOLD_PAPER_ENGINE_ENABLED === "true") {
      try {
        await paperCycleFn(env.GOLD_RESEARCH_DB, Date.now());
      } catch (error) {
        console.error("gold_paper_cycle_error", String(error?.message || "unknown").slice(0, 200));
      }
    }
    try {
      const delivery = await deliverTelegramOutbox(env.GOLD_RESEARCH_DB, env.GOLD_TELEGRAM_BOT_TOKEN, Date.now(), 20, undefined, (forecast, at) => validateForecastForDelivery(env.GOLD_RESEARCH_DB, forecast, at));
      if (delivery.attempted) console.log("gold_telegram_delivery", JSON.stringify(delivery));
    } catch (error) {
      console.error("gold_telegram_delivery_error", String(error?.message || "unknown").slice(0, 160));
    }
  }
}

export { collect, parseCandle, parseQuote, parseContractSpecs, parseCandleWindow, parseBingxCooldown, runPaperCycle, runForecastOnlyCycle };
