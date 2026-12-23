import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "./src/index.js";
import {
  buildForecastCandidate,
  resolveBarExit,
  runShadowEngine
} from "./src/shadow-engine.js";

class D1Statement {
  constructor(db, sql, params = []) { this.db = db; this.sql = sql; this.params = params; }
  bind(...params) { return new D1Statement(this.db, this.sql, params); }
  first() { return this.db.prepare(this.sql).get(...this.params) ?? null; }
  all() { return { results: this.db.prepare(this.sql).all(...this.params) }; }
  run() {
    const result = this.db.prepare(this.sql).run(...this.params);
    return { meta: { changes: Number(result.changes) } };
  }
}
class D1SQLite {
  constructor(db) { this.sqlite = db; }
  prepare(sql) { return new D1Statement(this.sqlite, sql); }
  async batch(statements) {
    this.sqlite.exec("BEGIN");
    try {
      const results = statements.map(statement => statement.run());
      this.sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }
}

function makeMarket(now) {
  const m1 = [], m5 = [];
  for (let i = 0; i < 22; i++) {
    const close = 1000 + i * 0.2;
    m1.push({
      symbol: "NCCOGOLD2USD-USDT", interval: "1m",
      open_time: now - 22 * 60_000 + i * 60_000,
      open: close - 0.1, high: close + 0.5, low: close - 0.5,
      close, volume: i === 21 ? 130 : 100, collected_at: now
    });
    const close5 = 1000 + i * 0.2;
    m5.push({
      symbol: "NCCOGOLD2USD-USDT", interval: "5m",
      open_time: now - 22 * 300_000 + i * 300_000,
      open: close5 - 0.1, high: close5 + 0.5, low: close5 - 0.5,
      close: close5, volume: 500, collected_at: now
    });
  }
  const last = m1[m1.length - 1].close;
  const quote = {
    symbol: "NCCOGOLD2USD-USDT", observed_at: now - 1000,
    bid: last - 0.02, ask: last + 0.02,
    bid_qty: 10, ask_qty: 10, collected_at: now - 1000
  };
  const specs = {
    symbol: "NCCOGOLD2USD-USDT", contract_size: 1,
    quantity_precision: 4, price_precision: 2,
    maker_fee_rate: 0.0002, taker_fee_rate: 0.0005,
    min_quantity: 0.0001, min_notional_usdt: 2,
    collected_at: now - 1000
  };
  return { m1, m5, quote, specs };
}

const now = 9_000_000; // aligned five-minute boundary for deterministic tests
const market = makeMarket(now);
const candidate = buildForecastCandidate({ ...market, now });
assert.equal(candidate.tradeAllowed, true);
assert.equal(candidate.side, "LONG");
assert.ok(candidate.takeProfit > candidate.entryMax);
assert.ok(candidate.stopLoss < candidate.entryMin);
assert.equal(candidate.expiresAt, now + 90_000);
assert.equal(buildForecastCandidate({
  ...market, now, quote: { ...market.quote, collected_at: now - 16_000 }
}).reason, "STALE_QUOTE");
assert.equal(buildForecastCandidate({
  ...market, now, specs: { ...market.specs, collected_at: now - 6 * 60_000 }
}).reason, "STALE_CONTRACT_SPECS");
assert.equal(buildForecastCandidate({
  ...market, now, quote: { ...market.quote, observed_at: now + 1 }
}).reason, "STALE_QUOTE", "even a one-millisecond future quote must not enter a decision");
assert.equal(buildForecastCandidate({
  ...market, now, specs: { ...market.specs, collected_at: now + 1 }
}).reason, "STALE_CONTRACT_SPECS", "future contract metadata must not enter a decision");

const bothLong = resolveBarExit("LONG", 100, 103, 98, { high: 104, low: 97 });
assert.equal(bothLong.reason, "SL", "ambiguous long bar must resolve SL-first");
const bothShort = resolveBarExit("SHORT", 100, 97, 102, { high: 103, low: 96 });
assert.equal(bothShort.reason, "SL", "ambiguous short bar must resolve SL-first");

const sqlite = new DatabaseSync(":memory:");
sqlite.exec("PRAGMA foreign_keys = ON");
for (const name of ["0001_init.sql", "0002_quotes.sql", "0003_paper_ledger.sql"]) {
  sqlite.exec(await readFile(new URL("./migrations/" + name, import.meta.url), "utf8"));
}
const d1 = new D1SQLite(sqlite);
sqlite.prepare("INSERT INTO contract_specs (symbol, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
  .run(market.specs.symbol, market.specs.contract_size, market.specs.quantity_precision,
    market.specs.price_precision, market.specs.maker_fee_rate, market.specs.taker_fee_rate,
    market.specs.min_quantity, market.specs.min_notional_usdt, market.specs.collected_at);
for (const candle of [...market.m1, ...market.m5]) {
  sqlite.prepare("INSERT INTO gold_candles (symbol, interval, open_time, open, high, low, close, volume, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(candle.symbol, candle.interval, candle.open_time, candle.open, candle.high,
      candle.low, candle.close, candle.volume, candle.collected_at);
}
sqlite.prepare("INSERT INTO gold_quotes (symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
  .run(market.quote.symbol, market.quote.observed_at, market.quote.bid, market.quote.ask,
    market.quote.bid_qty, market.quote.ask_qty, market.quote.collected_at);

const firstRun = await runShadowEngine(d1, now);
assert.equal(firstRun.forecastAction, "PENDING_ENTRY");

// A candle that closed before now but was persisted after now is not yet
// available to the live engine and cannot satisfy its warm-up requirement.
const lateDbSqlite = new DatabaseSync(":memory:");
lateDbSqlite.exec("PRAGMA foreign_keys = ON");
for (const name of ["0001_init.sql", "0002_quotes.sql", "0003_paper_ledger.sql"]) {
  lateDbSqlite.exec(await readFile(new URL("./migrations/" + name, import.meta.url), "utf8"));
}
const lateDb = new D1SQLite(lateDbSqlite);
lateDbSqlite.prepare("INSERT INTO contract_specs (symbol, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
  .run(market.specs.symbol, market.specs.contract_size, market.specs.quantity_precision,
    market.specs.price_precision, market.specs.maker_fee_rate, market.specs.taker_fee_rate,
    market.specs.min_quantity, market.specs.min_notional_usdt, market.specs.collected_at);
for (const candle of [...market.m1, ...market.m5]) {
  const delayed = candle.open_time === market.m1.at(-1).open_time ||
    candle.open_time === market.m5.at(-1).open_time;
  const collectedAt = delayed ? now + 1 : candle.collected_at;
  lateDbSqlite.prepare("INSERT INTO gold_candles (symbol, interval, open_time, open, high, low, close, volume, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(candle.symbol, candle.interval, candle.open_time, candle.open, candle.high,
      candle.low, candle.close, candle.volume, collectedAt);
}
lateDbSqlite.prepare("INSERT INTO gold_quotes (symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
  .run(market.quote.symbol, market.quote.observed_at, market.quote.bid, market.quote.ask,
    market.quote.bid_qty, market.quote.ask_qty, market.quote.collected_at);
const delayedRun = await runShadowEngine(lateDb, now);
assert.equal(delayedRun.forecastAction, "SKIPPED");
assert.equal(delayedRun.dataReason, "INSUFFICIENT_CLOSED_CANDLES",
  "live engine must exclude closed candles not yet collected at decision time");
assert.equal(lateDbSqlite.prepare("SELECT COUNT(*) AS n FROM paper_forecasts").get().n, 0);
lateDbSqlite.close();

const pending = sqlite.prepare("SELECT * FROM paper_trades WHERE status = 'PENDING_ENTRY'").get();
assert.ok(pending);
assert.equal(pending.model_version, "gold-shadow-v1");

const now2 = now + 60_000;
const quote2 = { ...market.quote, observed_at: now2 - 1000, collected_at: now2 - 1000 };
sqlite.prepare("INSERT INTO gold_quotes (symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
  .run(quote2.symbol, quote2.observed_at, quote2.bid, quote2.ask, quote2.bid_qty, quote2.ask_qty, quote2.collected_at);
const fillRun = await runShadowEngine(d1, now2);
assert.equal(fillRun.tradeAction, "TRADE_FILLED");
const openTrade = sqlite.prepare("SELECT * FROM paper_trades WHERE trade_id = ?").get(pending.trade_id);
assert.equal(openTrade.status, "OPEN");
assert.equal(openTrade.entry_execution_side, "ASK");
assert.equal(openTrade.timeout_at, now2 + 10 * 60_000);

const now3 = now2 + 60_000;
const stopQuote = {
  ...quote2, observed_at: now3 - 1000, collected_at: now3 - 1000,
  bid: Number(openTrade.stop_loss) - 0.02,
  ask: Number(openTrade.stop_loss) + 0.02
};
sqlite.prepare("INSERT INTO gold_quotes (symbol, observed_at, bid, ask, bid_qty, ask_qty, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
  .run(stopQuote.symbol, stopQuote.observed_at, stopQuote.bid, stopQuote.ask,
    stopQuote.bid_qty, stopQuote.ask_qty, stopQuote.collected_at);
// An OPEN trade must remain closable from its immutable contract snapshot,
// even if the latest public contract metadata has since gone stale.
sqlite.prepare("UPDATE contract_specs SET collected_at = ? WHERE symbol = ?")
  .run(now3 - 6 * 60_000, market.specs.symbol);
const closeRun = await runShadowEngine(d1, now3);
assert.equal(closeRun.tradeAction, "TRADE_CLOSED_SL");
const closed = sqlite.prepare("SELECT * FROM paper_trades WHERE trade_id = ?").get(pending.trade_id);
assert.equal(closed.status, "CLOSED");
assert.equal(closed.close_reason, "SL");
assert.equal(closed.exit_execution_side, "BID");
assert.ok(closed.fees_usdt > 0);
assert.ok(closed.slippage_usdt > 0);
assert.ok(closed.net_pnl_usdt < 0);
assert.equal(sqlite.prepare("SELECT active_trade_id FROM paper_accounts WHERE account_id = 'gold-scalper-default'").get().active_trade_id, null);
const api = await worker.fetch(new Request("https://collector.example/api/v1/paper/snapshot", {
  headers: { Origin: "https://danil0555.github.io" }
}), { GOLD_RESEARCH_DB: d1 });
assert.equal(api.status, 200);
const apiBody = await api.json();
assert.equal(apiBody.mode, "read-only");
assert.equal(apiBody.account.initial_balance_usdt, 100);
assert.equal(apiBody.trades[0].status, "CLOSED");
assert.equal(apiBody.activeTrade, null);
assert.equal(api.headers.get("Access-Control-Allow-Origin"), "https://danil0555.github.io");
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM paper_engine_runs").get().n, 0,
  "engine journal is written by Worker wrapper after execution");
assert.equal(sqlite.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
sqlite.close();
console.log("GOLD shadow-engine tests passed: closed-candle trend candidate, stale-data guards, SL-first bar resolver, D1 forecast, Ask fill, ten-minute timeout, Bid stop exit, fees and slippage.");
