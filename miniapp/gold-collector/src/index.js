import { runShadowEngine } from "./shadow-engine.js";
import { getPaperSnapshot } from "./paper-store.js";
import { parseHistoryExportParams, exportHistoricalDataset, MAX_COLLECTION_RUN_MS } from "./history-export.js";
import { fetchBingx } from "./bingx-client.js";

const SYMBOL = "NCCOGOLD2USD-USDT";
const CONTRACTS = "https://open-api.bingx.com/openApi/swap/v2/quote/contracts";
const SCHEDULE = "https://open-api.bingx.com/openApi/swap/v1/quote/tradingSchedule";
const KLINES = "https://open-api.bingx.com/openApi/swap/v3/quote/klines";
const MAX_AGE_MS = 3 * 60 * 60 * 1000; // accommodates 26 contiguous 5m candles plus API delay
const INTERVAL_MS = Object.freeze({ "1m": 60_000, "5m": 300_000 });
const MAX_QUOTE_AGE_MS = 15_000;

// The virtual ledger is opt-in. Applying its schema must never activate the engine by itself.
export function isPaperEngineEnabled(env) {
  return env?.GOLD_PAPER_ENGINE_ENABLED === "true";
}

function response(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders } });
}
const bingx = fetchBingx;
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
  if (bid <= 0 || ask <= bid || bidQty <= 0 || askQty <= 0) return null;
  return { symbol: SYMBOL, observed_at: Math.trunc(time), bid, ask, bid_qty: bidQty, ask_qty: askQty };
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
async function getTableColumns(db, tableName) {
  if (!/^[a-z_]+$/i.test(tableName)) throw new TypeError("invalid D1 table name");
  const result = await db.prepare("PRAGMA table_info(" + tableName + ")").all();
  return new Set((result?.results || []).map(column => column.name).filter(Boolean));
}

export async function getPersistedRateLimitCooldown(db, now = Date.now()) {
  if (!db || typeof db.prepare !== "function") throw new TypeError("D1 binding is required for persisted rate-limit checks");
  const since = Math.max(1, now - 5 * 60_000);
  const recent = await db.prepare(
    "SELECT completed_at, error FROM collection_runs WHERE status = 'error' AND completed_at >= ? AND error LIKE 'bingx_code_100410:%' ORDER BY completed_at DESC LIMIT 1"
  ).bind(since).first();
  if (!recent) return { active: false, retryAt: null };
  const completedAt = Number(recent.completed_at);
  if (!Number.isSafeInteger(completedAt) || completedAt <= 0) {
    throw new TypeError("D1 returned an invalid persisted rate-limit timestamp");
  }
  const errorText = String(recent.error || "");
  // Instant 100410 is a short burst throttle, not the fixed temporary block.
  if (errorText.startsWith("bingx_code_100410:instant:")) {
    return { active: false, retryAt: null, kind: "instant" };
  }
  const explicit = errorText.match(/retry_at=(\d{10,13})/);
  const legacyMessage = errorText.match(/retry after\s+(\d{10,13})/i);
  const timestampMatch = explicit || legacyMessage;
  const rawTimestamp = timestampMatch ? Number(timestampMatch[1]) : null;
  const parsedAt = Number.isSafeInteger(rawTimestamp) && rawTimestamp > 0
    ? (rawTimestamp < 100_000_000_000 ? rawTimestamp * 1000 : rawTimestamp) : null;
  const retryAt = parsedAt ?? completedAt + 5 * 60_000; // unclassified legacy events fail safe
  return {
    active: retryAt > now,
    retryAt,
    kind: explicit ? "blocked" : legacyMessage ? "legacy_timestamp" : "legacy"
  };
}

async function collect(env) {
  if (!env.GOLD_RESEARCH_DB) throw new Error("d1_binding_missing");
  const now = Date.now();
  const cooldown = await getPersistedRateLimitCooldown(env.GOLD_RESEARCH_DB, now);
  if (cooldown.active) {
    throw new Error("bingx_persisted_cooldown_until:" + cooldown.retryAt);
  }
  const contractData = await bingx(CONTRACTS + "?symbol=" + encodeURIComponent(SYMBOL));
  const contracts = Array.isArray(contractData) ? contractData : [contractData];
  const contract = contracts.find(x => x && x.symbol === SYMBOL);
  if (!contract || Number(contract.status) !== 1) throw new Error("gold_contract_not_active");
  const contractSpecs = parseContractSpecs(contract, Date.now());
  const scheduleData = await bingx(SCHEDULE + "?symbol=" + encodeURIComponent(SYMBOL));
  const schedules = Array.isArray(scheduleData) ? scheduleData : [scheduleData];
  const schedule = schedules.find(x => x && x.symbol === SYMBOL);
  if (!schedule || String(schedule.marketStatus).toLowerCase() !== "open") throw new Error("gold_market_not_open");
  const intervals = ["1m", "5m"];
  const rows = [];
  for (const interval of intervals) {
    const limit = interval === "1m" ? 30 : 26;
    const data = await bingx(KLINES + "?symbol=" + encodeURIComponent(SYMBOL) + "&interval=" + interval + "&limit=" + limit);
    if (!Array.isArray(data) || data.length < 3) throw new Error("invalid_klines_payload_" + interval);
    const parsed = parseCandleWindow(data, interval, now);
    if (!parsed) throw new Error("incomplete_or_gapped_candles_" + interval);
    rows.push(...parsed);
  }
  // Timestamp candles after their fetch completes; the quote is fetched afterward.
  const candleCollectedAt = Date.now();
  const quotePayload = await bingx("https://open-api.bingx.com/openApi/swap/v2/quote/bookTicker?symbol=" + encodeURIComponent(SYMBOL));
  const quoteCollectedAt = Date.now();
  const quoteRows = Array.isArray(quotePayload) ? quotePayload : [quotePayload?.book_ticker ?? quotePayload];
  const quote = parseQuote(quoteRows.find(x => x && x.symbol === SYMBOL), quoteCollectedAt);
  if (!quote) throw new Error("invalid_or_stale_book_ticker");
  const runId = crypto.randomUUID();
  const statements = rows.map(c => env.GOLD_RESEARCH_DB.prepare(
    "INSERT OR IGNORE INTO gold_candles (symbol, interval, open_time, open, high, low, close, volume, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(c.symbol, c.interval, c.open_time, c.open, c.high, c.low, c.close, c.volume, candleCollectedAt));
  const contractSpecsTable = await env.GOLD_RESEARCH_DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'contract_specs'"
  ).first();
  const contractSpecsHistoryTable = await env.GOLD_RESEARCH_DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'contract_specs_history'"
  ).first();
  if (contractSpecs && contractSpecsTable) {
    statements.push(env.GOLD_RESEARCH_DB.prepare(
      "INSERT INTO contract_specs (symbol, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(symbol) DO UPDATE SET contract_size = excluded.contract_size, quantity_precision = excluded.quantity_precision, price_precision = excluded.price_precision, maker_fee_rate = excluded.maker_fee_rate, taker_fee_rate = excluded.taker_fee_rate, min_quantity = excluded.min_quantity, min_notional_usdt = excluded.min_notional_usdt, collected_at = excluded.collected_at"
    ).bind(contractSpecs.symbol, contractSpecs.contract_size, contractSpecs.quantity_precision,
      contractSpecs.price_precision, contractSpecs.maker_fee_rate, contractSpecs.taker_fee_rate,
      contractSpecs.min_quantity, contractSpecs.min_notional_usdt, contractSpecs.collected_at));
    if (contractSpecsHistoryTable) {
      statements.push(env.GOLD_RESEARCH_DB.prepare(
      "INSERT OR IGNORE INTO contract_specs_history (symbol, collected_at, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(contractSpecs.symbol, contractSpecs.collected_at, contractSpecs.contract_size,
      contractSpecs.quantity_precision, contractSpecs.price_precision, contractSpecs.maker_fee_rate,
      contractSpecs.taker_fee_rate, contractSpecs.min_quantity, contractSpecs.min_notional_usdt));
    }
  }
  statements.push(env.GOLD_RESEARCH_DB.prepare(
    "INSERT OR IGNORE INTO gold_quotes (symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(quote.symbol, quote.observed_at, quote.bid, quote.ask, quote.bid_qty, quote.ask_qty, quoteCollectedAt));
  const contractSpecsPersisted = contractSpecs && contractSpecsTable ? 1 : 0;
  const contractSpecsHistoryPersisted = contractSpecs && contractSpecsHistoryTable ? 1 : 0;
  const completedAt = Date.now();
  if (completedAt - now > MAX_COLLECTION_RUN_MS) {
    throw new Error("collection_run_duration_exceeded");
  }
  const runColumns = await getTableColumns(env.GOLD_RESEARCH_DB, "collection_runs");
  const runFields = [
    ["run_id", runId], ["started_at", now], ["completed_at", completedAt],
    ["status", "success"], ["candles_seen", rows.length], ["quotes_seen", 1],
    ["contract_specs_seen", contractSpecsPersisted],
    ["contract_specs_history_seen", contractSpecsHistoryPersisted], ["error", null]
  ].filter(([name]) => runColumns.has(name));
  if (!["run_id", "started_at", "completed_at", "status", "candles_seen", "quotes_seen", "error"]
    .every(name => runColumns.has(name))) {
    throw new Error("collection_runs_required_columns_missing");
  }
  statements.push(env.GOLD_RESEARCH_DB.prepare(
    "INSERT INTO collection_runs (" + runFields.map(([name]) => name).join(", ") + ") VALUES (" +
    runFields.map(() => "?").join(", ") + ")"
  ).bind(...runFields.map(([, value]) => value)));
  await env.GOLD_RESEARCH_DB.batch(statements);
  return { status: "success", run_id: runId, symbol: SYMBOL, candles_seen: rows.length, quotes_seen: 1, contract_specs_persisted: contractSpecsPersisted, contract_specs_history_persisted: contractSpecsHistoryPersisted, collected_at: new Date(candleCollectedAt).toISOString() };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const corsAllowed = origin === "https://danil0555.github.io";
    const cors = corsAllowed ? {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Authorization",
      "Access-Control-Max-Age": "600",
      "Vary": "Origin"
    } : { "Vary": "Origin" };
    if (request.method === "OPTIONS") {
      if (!["/api/v1/paper/snapshot", "/api/v1/history/export"].includes(url.pathname) || !cors["Access-Control-Allow-Origin"]) {
        return response({ error: "cors_origin_not_allowed" }, 403);
      }
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method === "GET" && url.pathname === "/health") {
      return response({ service: "gold-scalper-shadow-collector", mode: "scheduled-shadow-paper-only", symbol: SYMBOL, writes: "separate D1 research database only; no exchange orders" }, 200, cors);
    }
    if (request.method === "GET" && url.pathname === "/api/v1/history/export") {
      const exportToken = env?.GOLD_HISTORY_EXPORT_TOKEN;
      if (typeof exportToken !== "string" || exportToken.length < 24) {
        return response({ error: "history_export_not_enabled" }, 503, cors);
      }
      if (request.headers.get("Authorization") !== "Bearer " + exportToken) {
        return response({ error: "history_export_unauthorized" }, 401, cors);
      }
      let params;
      try {
        params = parseHistoryExportParams(url);
      } catch {
        return response({ error: "invalid_history_export_parameters" }, 400, cors);
      }
      try {
        const dataset = await exportHistoricalDataset(env?.GOLD_RESEARCH_DB, params);
        return response({
          service: "gold-scalper-history-export",
          mode: "read-only",
          ...dataset
        }, 200, cors);
      } catch {
        return response({ error: "history_export_unavailable" }, 503, cors);
      }
    }
    if (request.method === "GET" && url.pathname === "/api/v1/paper/snapshot") {
      try {
        const requestedLimit = Number(url.searchParams.get("limit") || 30);
        const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(100, Math.trunc(requestedLimit))) : 30;
        const snapshot = await getPaperSnapshot(env?.GOLD_RESEARCH_DB, { forecastLimit: limit, tradeLimit: limit });
        return response({
          service: "gold-scalper-paper-ledger",
          mode: "read-only",
          symbol: SYMBOL,
          generatedAt: Date.now(),
          ...snapshot
        }, 200, cors);
      } catch {
        return response({ error: "paper_ledger_not_initialized" }, 503, cors);
      }
    }
    return response({ error: "not_found" }, 404, cors);
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil((async () => {
      const started = Date.now();
      let collectionRunId = null;
      try {
        const collected = await collect(env);
        collectionRunId = collected?.run_id ?? null;
      } catch (error) {
        if (env.GOLD_RESEARCH_DB) {
          collectionRunId = crypto.randomUUID();
          await env.GOLD_RESEARCH_DB.prepare(
            "INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, quotes_seen, error) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).bind(collectionRunId, started, Date.now(), "error", 0, 0, String(error?.message || "unknown").slice(0, 200)).run();
        }
      }

      // This timestamp is the actual decision boundary: collection and its D1
      // batch have completed, and the engine is about to inspect the persisted data.
      const decisionAt = Date.now();
      if (isPaperEngineEnabled(env)) {
        try {
          const engine = await runShadowEngine(env.GOLD_RESEARCH_DB, decisionAt);
          const journal = await env.GOLD_RESEARCH_DB.prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'paper_engine_runs'"
          ).first();
          if (journal) {
            await env.GOLD_RESEARCH_DB.prepare(
              "INSERT INTO paper_engine_runs (run_id, started_at, completed_at, status, trade_action, forecast_action, data_reason) VALUES (?, ?, ?, ?, ?, ?, ?)"
            ).bind(crypto.randomUUID(), decisionAt, Date.now(), engine.status,
              engine.tradeAction ?? null, engine.forecastAction ?? null,
              engine.dataReason ?? engine.reason ?? null).run();
          }
        } catch (error) {
          const journal = await env.GOLD_RESEARCH_DB.prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'paper_engine_runs'"
          ).first();
          if (journal) {
            await env.GOLD_RESEARCH_DB.prepare(
              "INSERT INTO paper_engine_runs (run_id, started_at, completed_at, status, trade_action, forecast_action, data_reason) VALUES (?, ?, ?, 'error', NULL, NULL, ?)"
            ).bind(crypto.randomUUID(), decisionAt, Date.now(),
              String(error?.message || "unknown").slice(0, 200)).run();
          }
        }
      } else {
        // Keep decision-time audit data flowing while the paper ledger remains inert.
      }
      if (collectionRunId && env.GOLD_RESEARCH_DB) {
        const runColumns = await getTableColumns(env.GOLD_RESEARCH_DB, "collection_runs");
        if (runColumns.has("decision_at")) {
          await env.GOLD_RESEARCH_DB.prepare(
            "UPDATE collection_runs SET decision_at = ? WHERE run_id = ?"
          ).bind(decisionAt, collectionRunId).run();
        }
      }
    })());
  }
};

export { collect, parseCandle, parseQuote, parseContractSpecs, parseCandleWindow, getTableColumns };
