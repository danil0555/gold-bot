import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import {
  getPaperSnapshot,
  recordPaperForecast,
  markPaperNotFilled,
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
  constructor(db) { this.sqlite = db; this.failAtStatement = null; }
  prepare(sql) { return new D1Statement(this.sqlite, sql); }
  async batch(statements) {
    this.sqlite.exec("BEGIN");
    try {
      const results = [];
      for (let i = 0; i < statements.length; i++) {
        if (this.failAtStatement === i) {
          this.failAtStatement = null;
          throw new Error("injected_d1_batch_failure");
        }
        results.push(statements[i].run());
      }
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
for (const name of ["0001_init.sql", "0002_quotes.sql", "0003_contract_specs.sql", "0004_telegram_alerts.sql"]) {
  sqlite.exec(await readFile(new URL("./migrations/" + name, import.meta.url), "utf8"));
}
sqlite.exec(await readFile(new URL("./optional-paper-ledger/0001_paper_ledger.sql", import.meta.url), "utf8"));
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

sqlite.prepare("INSERT INTO contract_specs (symbol, contract_size, quantity_precision, price_precision, maker_fee_rate, taker_fee_rate, min_quantity, min_notional_usdt, collected_at) VALUES ('NCCOGOLD2USD-USDT', 1, 4, 2, 0.0002, 0.0005, 0.0001, 2, 1000)").run();

// A D1 batch is atomic: inject a failure after the forecast INSERT has executed,
// then verify the forecast, pending trade, account reservation and event all roll back.
d1.failAtStatement = 1;
await assert.rejects(
  recordPaperForecast(d1, forecast("f-atomic-rollback", "LONG")),
  /injected_d1_batch_failure/
);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM paper_forecasts WHERE forecast_id='f-atomic-rollback'").get().n, 0);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM paper_trades WHERE trade_id='f-atomic-rollback'").get().n, 0);
assert.equal(sqlite.prepare("SELECT active_trade_id FROM paper_accounts WHERE account_id='gold-scalper-default'").get().active_trade_id, null);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM paper_events WHERE event_key='forecast:f-atomic-rollback:created'").get().n, 0);

const first = await recordPaperForecast(d1, forecast("f-long", "LONG"));
assert.equal(first.status, "PENDING_ENTRY");
const duplicateFirst = await recordPaperForecast(d1, forecast("f-long", "LONG"));
assert.equal(duplicateFirst.status, "PENDING_ENTRY", "replayed forecast must be idempotent");
assert.equal((await getPaperSnapshot(d1)).trades.length, 1, "duplicate forecast must not create another trade");
snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.stats.forecastCount, 2, "API stats must report all forecasts, not just the latest page");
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

const concurrentFill = await Promise.allSettled([
  markPaperFilled(d1, "f-long", { entryPrice: 2005, filledAt: 1100 }),
  markPaperFilled(d1, "f-long", { entryPrice: 2005, filledAt: 1100 })
]);
assert.equal(concurrentFill.filter(x => x.status === "fulfilled").length, 1, "only one concurrent fill may commit");
assert.equal(concurrentFill.filter(x => x.status === "rejected").length, 1, "duplicate concurrent fill must be rejected");
const filledLong = concurrentFill.find(x => x.status === "fulfilled").value;
assert.equal(filledLong.entry_execution_side, "ASK");
assert.equal(filledLong.entry_observed_at, 1100, "exchange timestamp defaults to fill timestamp when not supplied");
assert.equal(filledLong.quantity, 0.0049, "quantity must be rounded down to contract precision");
assert.ok(Math.abs(filledLong.position_notional_usdt - 9.8245) < 1e-10,
  "trade must store actual notional after quantity precision rounding");
assert.ok(filledLong.position_notional_usdt <= 10, "actual notional must never exceed the fixed 10 USDT cap");
assert.equal(filledLong.timeout_at, 901100);

const closePayload = {
  closedAt: 1200, exitPrice: 2020,
  grossPnlUsdt: 0.075, feesUsdt: 0.02, slippageUsdt: 0.005,
  costsUsdt: 0.025, netPnlUsdt: 0.05, reason: "TP"
};
await assert.rejects(
  closePaperTradeInD1(d1, "f-long", {...closePayload, costsUsdt: 0.02, netPnlUsdt: 0.055}),
  /total costs must equal fees plus slippage/
);
await assert.rejects(
  closePaperTradeInD1(d1, "f-long", {...closePayload, reason: "MANUAL"}),
  /close reason is invalid/
);
assert.equal((await getPaperSnapshot(d1)).activeTrade.trade_id, "f-long",
  "invalid close accounting must not mutate the active trade or account");
const concurrentClose = await Promise.allSettled([
  closePaperTradeInD1(d1, "f-long", closePayload),
  closePaperTradeInD1(d1, "f-long", closePayload)
]);
assert.equal(concurrentClose.filter(x => x.status === "fulfilled").length, 1,
  "exactly one concurrent close may commit");
assert.equal(concurrentClose.filter(x => x.status === "rejected").length, 1,
  "the duplicate concurrent close must be rejected");
const closedLong = concurrentClose.find(x => x.status === "fulfilled").value;
assert.equal(closedLong.exit_execution_side, "BID");
assert.equal(closedLong.status, "CLOSED");
snapshot = await getPaperSnapshot(d1);
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10);
assert.equal(snapshot.activeTrade, null);
assert.ok(Math.abs((await getPaperSnapshot(d1)).account.balance_usdt - 100.05) < 1e-10);

const second = await recordPaperForecast(d1, forecast("f-short", "SHORT"));
assert.equal(second.status, "PENDING_ENTRY");
const notFilled = await markPaperNotFilled(d1, "f-short", 1300, "PRICE_LEFT_ENTRY_ZONE");
assert.equal(notFilled.status, "NOT_FILLED");
snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.activeTrade, null);
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10);

const concurrent = await Promise.all([
  recordPaperForecast(d1, forecast("f-concurrent-long", "LONG")),
  recordPaperForecast(d1, forecast("f-concurrent-short", "SHORT"))
]);
assert.equal(concurrent.filter(x => x.status === "PENDING_ENTRY").length, 1,
  "concurrent forecast creation must reserve only one active trade");
assert.equal(concurrent.filter(x => x.status === "OBSERVATION_ONLY").length, 1,
  "the overlapping forecast must remain observation-only");
const concurrentActive = await getPaperSnapshot(d1);
assert.ok(concurrentActive.activeTrade);
await markPaperNotFilled(d1, concurrentActive.activeTrade.trade_id, 1350, "CONCURRENCY_TEST_RELEASE");
assert.equal((await getPaperSnapshot(d1)).activeTrade, null);

const third = await recordPaperForecast(d1, forecast("f-short-open", "SHORT"));
assert.equal(third.status, "PENDING_ENTRY");
const filledShort = await markPaperFilled(d1, "f-short-open", { entryPrice: 1995, filledAt: 1400 });
assert.equal(filledShort.entry_execution_side, "BID");
assert.equal(filledShort.quantity, 0.005);
assert.ok(Math.abs(filledShort.position_notional_usdt - 9.975) < 1e-10);
const closedShort = await closePaperTradeInD1(d1, "f-short-open", {
  closedAt: 1500, exitPrice: 1995,
  grossPnlUsdt: 0, feesUsdt: 0, slippageUsdt: 0,
  costsUsdt: 0, netPnlUsdt: 0, reason: "TIME_EXIT"
});
assert.equal(closedShort.exit_execution_side, "ASK");
snapshot = await getPaperSnapshot(d1);
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10);
assert.equal(snapshot.stats.closedTrades, 2);
assert.equal(snapshot.stats.wins, 1);
assert.equal(snapshot.stats.losses, 0);
assert.equal(snapshot.stats.breakeven, 1,
  "zero-net-PnL closes must be classified separately, not counted as losses");
assert.equal(snapshot.stats.winRatePct, 100,
  "win rate denominator must exclude breakeven closes");

// A loss that would violate the account's non-negative balance constraint must
// roll back the entire close batch: the trade remains OPEN, the reservation
// remains held, and no close event or partial balance mutation is committed.
const lossForecast = await recordPaperForecast(d1, forecast("f-loss-open", "LONG"));
assert.equal(lossForecast.status, "PENDING_ENTRY");
await markPaperFilled(d1, "f-loss-open", { entryPrice: 2005, filledAt: 1600 });
const insolventClose = {
  closedAt: 1700, exitPrice: 1800,
  grossPnlUsdt: -100.075, feesUsdt: 0.02, slippageUsdt: 0.005,
  costsUsdt: 0.025, netPnlUsdt: -100.10, reason: "SL"
};
await assert.rejects(closePaperTradeInD1(d1, "f-loss-open", insolventClose));
snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.activeTrade.trade_id, "f-loss-open",
  "failed balance update must roll back the trade close");
assert.equal(snapshot.activeTrade.status, "OPEN");
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10,
  "failed close must preserve the account balance");
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM paper_events WHERE event_key='trade:f-loss-open:closed'").get().n, 0,
  "failed close must not append a close event");
// A synthetic failure after the trade row is updated but before the account
// update must also roll back every statement in the D1 batch.
d1.failAtStatement = 1;
await assert.rejects(closePaperTradeInD1(d1, "f-loss-open", {
  closedAt: 1750, exitPrice: 2005,
  grossPnlUsdt: 0, feesUsdt: 0, slippageUsdt: 0,
  costsUsdt: 0, netPnlUsdt: 0, reason: "TIME_EXIT"
}), /injected_d1_batch_failure/);
snapshot = await getPaperSnapshot(d1);
assert.equal(snapshot.activeTrade.status, "OPEN",
  "mid-batch failure must restore the trade to OPEN");
assert.ok(Math.abs(snapshot.account.balance_usdt - 100.05) < 1e-10,
  "mid-batch failure must preserve the account balance");
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM paper_events WHERE event_key='trade:f-loss-open:closed'").get().n, 0,
  "mid-batch failure must not append a close event");
// Recover the test fixture without deciding a real deficit/liquidation policy.
await closePaperTradeInD1(d1, "f-loss-open", {
  closedAt: 1800, exitPrice: 2005,
  grossPnlUsdt: 0, feesUsdt: 0, slippageUsdt: 0,
  costsUsdt: 0, netPnlUsdt: 0, reason: "TIME_EXIT"
});
assert.ok(Math.abs((await getPaperSnapshot(d1)).account.balance_usdt - 100.05) < 1e-10);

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
