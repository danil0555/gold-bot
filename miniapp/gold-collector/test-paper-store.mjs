import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import {
  getPaperSnapshot,
  recordPaperForecast,
  markPaperNotFilled,
  expirePendingPaperTrade,
  markPaperFilled,
  closePaperTradeInD1
} from "./src/paper-store.js";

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

const sqlite = new DatabaseSync(":memory:");
sqlite.exec("PRAGMA foreign_keys = ON");
for (const name of ["0001_init.sql", "0002_quotes.sql", "0003_paper_ledger.sql", "0006_normalize_coin_quantity_contract_size.sql"]) {
  sqlite.exec(await readFile(new URL("./migrations/" + name, import.meta.url), "utf8"));
}
const d1 = new D1SQLite(sqlite);
const forecast = (id, side, extra = {}) => ({
  id, side, createdAt: 1000, expiresAt: 2000,
  entryMin: side === "LONG" ? 2000 : 1990,
  entryMax: side === "LONG" ? 2010 : 2000,
  takeProfit: side === "LONG" ? 2030 : 1970,
  stopLoss: side === "LONG" ? 1980 : 2020,
  modelVersion: "paper-store-test-v1",
  tradeAllowed: true,
  ...extra
});

let snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.account.balance_usdt, 100);
assert.equal(snapshot.account.position_notional_usdt, 10);

const noSpecs = await recordPaperForecast(d1, forecast("f-no-specs", "LONG"));
assert.equal(noSpecs.status, "NO_TRADE");
assert.equal(noSpecs.status_reason, "CONTRACT_SPECS_UNAVAILABLE");

sqlite.prepare("INSERT INTO contract_specs (symbol, contract_size, exchange_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at) VALUES ('NCCOGOLD2USD-USDT', 1, 0.0001, 4, 2, 0.0002, 0.0005, 0.0006, 2, 1000)").run();

const first = await recordPaperForecast(d1, forecast("f-long", "LONG"));
assert.equal(first.status, "PENDING_ENTRY");
snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.activeTrade.trade_id, "f-long");

const opposite = await recordPaperForecast(d1, forecast("f-opposite", "SHORT"));
assert.equal(opposite.status, "OBSERVATION_ONLY");
assert.equal(opposite.status_reason, "OPPOSITE_FORECAST_WHILE_ACTIVE");
assert.equal((await getPaperSnapshot(d1)).trades.length, 1);

const blocked = await recordPaperForecast(d1, forecast("f-no-trade", "SHORT", {
  tradeAllowed: false, noTradeReason: "STALE_DATA"
}));
assert.equal(blocked.status, "NO_TRADE");
assert.equal(blocked.status_reason, "STALE_DATA");

sqlite.prepare("UPDATE paper_trades SET min_quantity = 0.01 WHERE trade_id = 'f-long'").run();
await assert.rejects(
  markPaperFilled(d1, "f-long", { entryPrice: 2005, filledAt: 1100 }),
  /paper_position_below_contract_minimum/
);
sqlite.prepare("UPDATE paper_trades SET min_quantity = 0.0001 WHERE trade_id = 'f-long'").run();
const filledLong = await markPaperFilled(d1, "f-long", { entryPrice: 2005, filledAt: 1100 });
assert.equal(filledLong.entry_execution_side, "ASK");
assert.equal(filledLong.quantity, 0.0049, "quantity must be rounded down to contract precision");
assert.equal(filledLong.timeout_at, 601100, "default virtual holding period is capped at ten minutes");

const closedLong = await closePaperTradeInD1(d1, "f-long", {
  closedAt: 1200, exitPrice: 2020,
  grossPnlUsdt: 0.075, feesUsdt: 0.02, slippageUsdt: 0.005,
  costsUsdt: 0.025, netPnlUsdt: 0.05, reason: "TP"
});
assert.equal(closedLong.exit_execution_side, "BID");
assert.equal(closedLong.status, "CLOSED");
snapshot = await getPaperSnapshot(d1);
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10);
assert.equal(snapshot.activeTrade, null);

await assert.rejects(
  closePaperTradeInD1(d1, "f-long", {
    closedAt: 1201, exitPrice: 2020, grossPnlUsdt: 0.075,
    feesUsdt: 0.02, slippageUsdt: 0.005, costsUsdt: 0.025,
    netPnlUsdt: 0.05, reason: "TP"
  }),
  /trade_not_open_or_not_active/
);
assert.ok(Math.abs((await getPaperSnapshot(d1)).account.balance_usdt - 100.05) < 1e-10);

const second = await recordPaperForecast(d1, forecast("f-short", "SHORT"));
assert.equal(second.status, "PENDING_ENTRY");
const notFilled = await markPaperNotFilled(d1, "f-short", 1300, "PRICE_LEFT_ENTRY_ZONE");
assert.equal(notFilled.status, "NOT_FILLED");
snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.activeTrade, null);
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10);

const expiring = await recordPaperForecast(d1, forecast("f-expiring", "LONG", { expiresAt: 1400 }));
assert.equal(expiring.status, "PENDING_ENTRY");
const expired = await expirePendingPaperTrade(d1, 1400);
assert.equal(expired.status, "NOT_FILLED");
assert.equal(expired.status_reason, "ENTRY_WINDOW_EXPIRED");
snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.activeTrade, null);
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10);

const raced = await Promise.all([
  recordPaperForecast(d1, forecast("f-race-long", "LONG")),
  recordPaperForecast(d1, forecast("f-race-short", "SHORT"))
]);
assert.deepEqual(raced.map(item => item.status).sort(), ["OBSERVATION_ONLY", "PENDING_ENTRY"]);
assert.equal((await getPaperSnapshot(d1)).trades.filter(item => ["PENDING_ENTRY", "OPEN"].includes(item.status)).length, 1);
await markPaperNotFilled(d1, raced.find(item => item.status === "PENDING_ENTRY").forecast_id, 1600, "CONCURRENCY_TEST_CLEANUP");

const third = await recordPaperForecast(d1, forecast("f-short-open", "SHORT"));
assert.equal(third.status, "PENDING_ENTRY");
const filledShort = await markPaperFilled(d1, "f-short-open", { entryPrice: 1995, filledAt: 1400 });
assert.equal(filledShort.entry_execution_side, "BID");
assert.equal(filledShort.quantity, 0.005);
const closedShort = await closePaperTradeInD1(d1, "f-short-open", {
  closedAt: 1500, exitPrice: 1980,
  grossPnlUsdt: 0.075, feesUsdt: 0.02, slippageUsdt: 0.005,
  costsUsdt: 0.025, netPnlUsdt: 0.05, reason: "TP"
});
assert.equal(closedShort.exit_execution_side, "ASK");
assert.ok(Math.abs((await getPaperSnapshot(d1)).account.balance_usdt - 100.10) < 1e-10);

sqlite.prepare("UPDATE paper_accounts SET balance_usdt = 5 WHERE account_id = 'gold-scalper-default'").run();
const insufficient = await recordPaperForecast(d1, forecast("f-insufficient", "LONG"));
assert.equal(insufficient.status, "NO_TRADE");
assert.equal(insufficient.status_reason, "INSUFFICIENT_PAPER_BALANCE");
assert.equal((await getPaperSnapshot(d1)).activeTrade, null);

const events = sqlite.prepare("SELECT COUNT(*) AS n, COUNT(DISTINCT event_key) AS distinct_n FROM paper_events").get();
assert.equal(events.n, events.distinct_n);
assert.equal(sqlite.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
sqlite.close();
console.log("GOLD D1 paper-store tests passed: persistent 100/10 account, observation-only opposite forecast, NO_TRADE, Ask/Bid execution, net PnL once-only, NOT_FILLED, insufficient balance, idempotent event journal.");
