import assert from "node:assert/strict";
import { default as worker, parseCandle, parseQuote, parseContractSpecs, parseCandleWindow, parseMarkPriceCandle, parseMarkPriceWindow, parseDepthSnapshot } from "./src/index.js";
import { unsubscribeTelegramUser, deliverTelegramOutbox } from "./src/telegram-alerts.js";
const now = Date.now();
const minute = Math.floor(now / 60_000) * 60_000 - 60_000;
const fiveMinute = Math.floor(now / 300_000) * 300_000 - 300_000;
const valid = { time: minute, open: "4000", high: "4010", low: "3990", close: "4005", volume: "12" };
assert.equal(parseCandle(valid, "1m", now).close, 4005);
assert.equal(parseCandle({ ...valid, high: "3999" }, "1m", now), null);
assert.equal(parseCandle({ ...valid, time: minute + 60_000 }, "1m", now), null, "forming candle must be rejected");
assert.equal(parseCandle({ ...valid, time: minute - 1 }, "1m", now), null, "off-grid candle must be rejected");
assert.equal(parseCandle({ ...valid, time: now - 3 * 60 * 60 * 1000 }, "1m", now), null);
assert.equal(parseCandle({ ...valid, time: fiveMinute }, "5m", now).close, 4005);
assert.equal(parseCandle(valid, "2m", now), null);
const quote = { symbol: "NCCOGOLD2USD-USDT", time: now, bidPrice: "4000", askPrice: "4000.5", bidQty: "2", askQty: "3" };
assert.equal(parseQuote(quote, now).ask, 4000.5);
const bingxQuote = { symbol: "NCCOGOLD2USD-USDT", time: now, bid_price: "3603.27", ask_price: "3603.28", bid_qty: "140.6971", ask_qty: "297.3634" };
assert.deepEqual(parseQuote(bingxQuote, now), {
  symbol: "NCCOGOLD2USD-USDT", observed_at: now, bid: 3603.27, ask: 3603.28, bid_qty: 140.6971, ask_qty: 297.3634
}, "BingX book_ticker snake_case payload must be accepted");
assert.equal(parseQuote({ ...quote, askPrice: "3999" }, now), null);
assert.equal(parseQuote({ ...quote, time: now - 20_000 }, now), null);
assert.equal(parseQuote({ ...quote, time: now + 10_000 }, now), null);

const validDepth = { T: now, bids: [[4000, 5], [3999.9, 7]], asks: [[4000.1, 6], [4000.2, 8]] };
assert.equal(parseDepthSnapshot(validDepth, now, now - 20, now).levelCount, 2);
assert.equal(parseDepthSnapshot({ ...validDepth, bids: [[3999.9, 7], [4000, 5]] }, now, now - 20, now), null,
  "unsorted bids must be rejected");
assert.equal(parseDepthSnapshot({ ...validDepth, asks: [[4000.2, 8], [4000.1, 6]] }, now, now - 20, now), null,
  "unsorted asks must be rejected");
assert.equal(parseDepthSnapshot({ ...validDepth, asks: [[3999.9, 8], [4000.1, 6]] }, now, now - 20, now), null,
  "crossed books must be rejected");
assert.equal(parseDepthSnapshot({ ...validDepth, T: now - 20_000 }, now, now - 20, now), null,
  "stale depth snapshots must be rejected");
assert.equal(parseDepthSnapshot(validDepth, now, now + 1, now), null,
  "non-monotonic request/response timestamps must be rejected");
assert.equal(parseDepthSnapshot({ ...validDepth, bids: [[4000, 0]] }, now, now - 20, now), null,
  "zero quantity must be rejected");
const contractSpecs = parseContractSpecs({
  symbol: "NCCOGOLD2USD-USDT", status: 1, size: "1",
  quantityPrecision: 4, pricePrecision: 2,
  makerFeeRate: "0.0002", takerFeeRate: "0.0005",
  tradeMinQuantity: "0.0001", tradeMinUSDT: "2"
}, now);
assert.deepEqual(contractSpecs, {
  symbol: "NCCOGOLD2USD-USDT", contract_size: 1,
  quantity_precision: 4, price_precision: 2,
  maker_fee_rate: 0.0002, taker_fee_rate: 0.0005,
  min_quantity: 0.0001, min_notional_usdt: 2, collected_at: now
});
assert.equal(parseContractSpecs({ symbol: "NCCOGOLD2USD-USDT", size: "1" }, now), null,
  "incomplete contract specifications must fail closed for paper execution");

const nextMinute = Math.floor(now / 60_000) * 60_000;
const forming = { ...valid, time: nextMinute };
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000}, {...valid, time: minute}], "1m", now).length, 2);
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000}, {...valid, time: minute}, forming], "1m", now).length, 2, "only newest forming candle may be excluded");
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000, high: "3999"}, {...valid, time: minute}], "1m", now), null, "invalid oldest candle must reject the entire window");
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000}, {...valid, time: minute + 60_000}], "1m", now), null, "gapped window must reject");
assert.equal(parseCandleWindow([{...valid, time: minute}, {...valid, time: minute - 60_000}], "1m", now).length, 2, "out-of-order API rows are normalized by timestamp");
const markNow = Math.floor(now / 60_000) * 60_000;
const markRows = [
  { openTime: markNow - 120_000, closeTime: markNow - 60_001, open: "4000", high: "4010", low: "3995", close: "4005", volume: "0" },
  { openTime: markNow - 60_000, closeTime: markNow - 1, open: "4005", high: "4012", low: "4001", close: "4008", volume: "0" }
];
assert.equal(parseMarkPriceCandle(markRows[0], now).close, 4005);
assert.equal(parseMarkPriceCandle({...markRows[0], high:"3999"}, now), null,
  "mark-price OHLC inconsistencies must fail closed");
assert.equal(parseMarkPriceCandle({...markRows[0], openTime:markNow}, now), null,
  "forming mark-price candles cannot be used as closed history");
assert.equal(parseMarkPriceWindow(markRows, now).length, 2);
assert.equal(parseMarkPriceWindow([markRows[0], {...markRows[1], openTime:markRows[1].openTime+120_000}], now), null,
  "mark-price windows with gaps must be rejected");
assert.equal(parseMarkPriceWindow([markRows[1], markRows[0]], now).length, 2,
  "mark-price windows are normalized chronologically");
const markWithForming = [...markRows, {
  openTime:markNow, closeTime:markNow, open:"4008", high:"4011", low:"4007", close:"4009", volume:"0"
}];
assert.equal(parseMarkPriceWindow(markWithForming, now).length, 2,
  "only the newest forming mark-price candle may be excluded");
assert.equal(parseMarkPriceCandle({...markRows[0], closeTime:markRows[0].openTime+59_999}, now).close, 4005,
  "exchange candle closeTime may be later than wall clock for an in-progress interval");
assert.equal(parseMarkPriceCandle({...markRows[0], closeTime:markRows[0].openTime+60_000}, now), null,
  "mark candle closeTime must remain inside its one-minute interval");
assert.equal(parseMarkPriceWindow([markRows[0], {...markRows[1], high:"3999"}], now), null,
  "invalid mark-price row rejects the entire window");
const health = await worker.fetch(new Request("https://collector.example/health"));
assert.equal(health.status, 200);
assert.equal((await health.json()).mode, "scheduled-read-only-forecast");

const forecastRows = Array.from({ length: 5 }, (_, i) => ({
  forecast_id: "gold-" + (5 - i), created_at: 500 - i * 100,
  side: i % 2 ? "SHORT" : "LONG", status: "SIGNAL", payload_json: "{}"
}));
const forecastDb = {
  prepare(sql) {
    return {
      sql, values: [],
      bind(...values) { this.values = values; return this; },
      async all() {
        if (this.sql.includes("GROUP BY status, outcome_status")) return { results: [{ status:"SIGNAL", outcome_status:"TP_HIT", count:3 }, { status:"SIGNAL", outcome_status:"SL_HIT", count:2 }, { status:"OBSERVATION", outcome_status:"PENDING", count:4 }] };
        return { results: forecastRows.slice(this.values[1], this.values[1] + this.values[0]) };
      },
      async first() { return { total: 5 }; }
    };
  }
};
const forecastResponse = await worker.fetch(
  new Request("https://collector.example/api/forecasts?limit=2&offset=2"),
  { GOLD_RESEARCH_DB: forecastDb }
);
assert.equal(forecastResponse.status, 200);
const forecastPayload = await forecastResponse.json();
assert.equal(forecastPayload.total, 5);
assert.equal(forecastPayload.offset, 2);
assert.equal(forecastPayload.limit, 2);
assert.equal(forecastPayload.items.length, 2);
assert.equal(forecastPayload.has_more, true);
assert.equal(forecastPayload.next_offset, 4);
assert.deepEqual(forecastPayload.signal_outcome_summary, { TP_HIT: 3, SL_HIT: 2 });
assert.deepEqual(forecastPayload.observation_outcome_summary, { PENDING: 4 });

const entryForecastId = "gold-entry-check-test";
const entryForecast = {
  forecast_id: entryForecastId, created_at: Date.now() - 10_000,
  expires_at: Date.now() + 60_000, side: "LONG", status: "SIGNAL",
  entry_min: 3999, entry_max: 4001, take_profit: 4002, stop_loss: 3998
};
const entryDb = {
  prepare(sql) {
    return {
      sql, values: [],
      bind(...values) { this.values = values; return this; },
      async first() {
        if (this.sql.includes("FROM gold_forecasts")) return entryForecast;
        if (this.sql.includes("FROM contract_specs")) return {
          price_precision: 2, collected_at: Date.now() - 1_000
        };
        return null;
      }
    };
  }
};
const originalFetch = globalThis.fetch;
globalThis.fetch = async url => {
  const value = String(url);
  let payload;
  if (value.includes("tradingSchedule")) {
    const t = Date.now();
    payload = { code: 0, data: [{ symbol: "NCCOGOLD2USD-USDT", marketStatus: "open",
      sessions: [{ type: "REGULAR", startTime: t - 60_000, endTime: t + 60_000 }] }] };
  } else if (value.includes("/server/time")) {
    payload = { code: 0, data: { serverTime: Date.now() } };
  } else if (value.includes("premiumIndex")) {
    payload = { code: 0, data: {
      symbol: "NCCOGOLD2USD-USDT", markPrice: "4000", indexPrice: "4000",
      lastFundingRate: "0.00005", nextFundingTime: Date.now() + 60 * 60_000,
      fundingIntervalHours: 4, updateTime: Date.now()
    } };
  } else if (value.includes("bookTicker")) {
    payload = { code: 0, data: { book_ticker: {
      symbol: "NCCOGOLD2USD-USDT", bid_price: 4000, ask_price: 4000.01,
      bid_qty: 10, ask_qty: 10, time: Date.now()
    } } };
  } else if (value.includes("/depth")) {
    const t = Date.now();
    payload = { code: 0, data: { T: t,
      bids: [[4000, 10], [3999.99, 10]], asks: [[4000.01, 10], [4000.02, 10]]
    } };
  } else {
    throw new Error("unexpected_entry_check_url:" + value);
  }
  return new Response(JSON.stringify(payload), {
    status: 200, headers: { "Content-Type": "application/json" }
  });
};
try {
  const entryResponse = await worker.fetch(new Request("https://collector.example/api/entry-check", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ forecastId: entryForecastId })
  }), { GOLD_RESEARCH_DB: entryDb });
  assert.equal(entryResponse.status, 200);
  const entryResult = await entryResponse.json();
  assert.equal(entryResult.ok, true, JSON.stringify(entryResult));
  assert.equal(entryResult.state, "PRE_SEND_ENTRY_SNAPSHOT_VALIDATED");
  assert.equal(entryResult.executableEntry, 4000.01);
  assert.equal(entryResult.sessionType, "REGULAR");
  assert.ok(entryResult.quoteAgeMs <= 2_000);
} finally {
  globalThis.fetch = originalFetch;
}
const missingEntryResponse = await worker.fetch(new Request("https://collector.example/api/entry-check", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ forecastId: "missing" })
}), { GOLD_RESEARCH_DB: {
  prepare() { return { bind() { return this; }, async first() { return null; } }; }
} });
assert.equal(missingEntryResponse.status, 404);
assert.equal((await missingEntryResponse.json()).reason, "FORECAST_NOT_FOUND");

const stateUnavailable = await worker.fetch(new Request("https://collector.example/api/paper/state"), {});
assert.equal(stateUnavailable.status, 404, "paper API remains hidden while optional ledger is disabled");
const preflight = await worker.fetch(new Request("https://collector.example/api/paper/state", { method: "OPTIONS" }));
assert.equal(preflight.status, 204);
const missing = await worker.fetch(new Request("https://collector.example/"), {});
assert.equal(missing.status, 404);

const optOutCalls = [];
const optOutDb = {
  prepare(sql) {
    return { sql, values: [], bind(...values) { this.values = values; return this; },
      async run() { return { meta: { changes: 1 } }; } };
  },
  async batch(statements) { optOutCalls.push(...statements); return []; }
};
assert.deepEqual(await unsubscribeTelegramUser(optOutDb, "123456", now), { enabled: false });
assert.equal(optOutCalls.length, 2, "opt-out atomically disables subscription and closes queued alerts");
assert.match(optOutCalls[0].sql, /UPDATE gold_telegram_subscriptions SET enabled = 0/);
assert.match(optOutCalls[1].sql, /UPDATE gold_telegram_outbox SET status = 'DEAD'/);
assert.match(optOutCalls[1].sql, /status IN \('PENDING', 'RETRY', 'SENDING'\)/);
assert.deepEqual(optOutCalls[1].values, ["123456"]);
let claimSql = "";
const deliveryDb = {
  prepare(sql) {
    claimSql = sql;
    return { bind() { return this; }, async all() { return { results: [{
      outbox_id: "queued-1", telegram_user_id: "123456", chat_id: "123456",
      message_text: "test", attempts: 0
    }] }; }, async run() { return { meta: { changes: 0 } }; } };
  }
};
assert.deepEqual(await deliverTelegramOutbox(deliveryDb, "not-used", now), { attempted: 1, sent: 0, deferred: false });
assert.match(claimSql, /EXISTS \(SELECT 1 FROM gold_telegram_subscriptions/);
assert.match(claimSql, /s.enabled = 1/, "delivery claim must re-check opt-in state");
console.log("GOLD collector tests passed: candle validation, Telegram opt-out queue cancellation, enabled-subscription delivery guard, health route, paginated forecast history and 404.");
