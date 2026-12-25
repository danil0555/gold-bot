import assert from "node:assert/strict";
import {
  isFreshPaperQuote,
  findLatestForecastBoundary,
  buildPaperForecast,
  findPaperBarrierTrigger,
  conservativePaperExitPrice,
  calculatePaperCloseAccounting
} from "./src/paper-cycle.js";

const slot = 1_800_000_000_000;
const candles = Array.from({length: 80}, (_, i) => {
  const open = 2000 + i * 0.2;
  const close = open + 0.2;
  return {
    open_time: slot - 80 * 60_000 + i * 60_000,
    open, high: close + 0.1, low: open - 0.1, close, volume: 100 + i
  };
});
const quote = {
  bid: 2016.09, ask: 2016.1,
  observed_at: slot + 400, collected_at: slot + 500
};
const specs = {
  contract_size: 1, quantity_precision: 3, price_precision: 2,
  taker_fee_rate: 0.0005, min_quantity: 0.001, min_notional_usdt: 5, collected_at: slot
};

assert.equal(findLatestForecastBoundary(candles, slot + 1000), slot);
const delayedCandles = [...candles, {...candles.at(-1), open_time: slot}];
assert.equal(findLatestForecastBoundary(delayedCandles, slot + 70_000), slot, "a delayed cron should still find the most recent closed five-minute boundary without lookahead");
assert.equal(findLatestForecastBoundary(delayedCandles, slot + 100_000), null, "stale forecast boundaries must not be replayed");
assert.equal(isFreshPaperQuote(quote, slot + 1000, 90_000, 0.05), true);
assert.equal(isFreshPaperQuote({...quote, ask: 2016.2}, slot + 1000, 90_000, 0.05), false,
  "wide spreads must block paper execution");
assert.equal(isFreshPaperQuote({...quote, collected_at: slot - 100_000}, slot + 1000), false);
assert.equal(isFreshPaperQuote({...quote, observed_at: slot + 30_000}, slot + 1000), false);

const forecast = buildPaperForecast(candles, slot, quote, specs);
assert.ok(forecast);
assert.equal(forecast.side, "LONG");
assert.equal(forecast.tradeAllowed, true);
const neutralCandles = Array.from({length: 80}, (_, i) => ({
  open_time: slot - 80 * 60_000 + i * 60_000,
  open: 2000, high: 2001, low: 1999, close: 2000, volume: 100
}));
assert.equal(buildPaperForecast(neutralCandles, slot, quote, specs), null,
  "an exactly neutral composite score must not be persisted as a LONG forecast");
assert.equal(forecast.createdAt, slot + 30_000,
  "default evaluation timestamp must not be backdated to the candle boundary");
assert.equal(forecast.payload.decisionBoundaryAt, slot,
  "the forecast must retain its separate closed-candle decision boundary");
assert.equal(forecast.expiresAt, forecast.createdAt + forecast.payload.horizonMinutes * 60_000,
  "forecast expiry must start at actual evaluation time");
assert.ok(forecast.takeProfit > forecast.entryMax);
assert.ok(forecast.stopLoss < forecast.entryMin);
for (const level of [forecast.entryMin, forecast.entryMax, forecast.takeProfit, forecast.stopLoss]) {
  assert.ok(Math.abs(level * 100 - Math.round(level * 100)) < 1e-8, "forecast levels must align to contract price precision");
}
assert.ok([5, 7, 10, 15].includes(forecast.payload.horizonMinutes));
assert.equal(buildPaperForecast(candles.slice(0, 40), slot, quote, specs), null);
assert.equal(buildPaperForecast(candles, slot, {...quote, collected_at: slot - 100_000}, specs).tradeAllowed, false);
assert.equal(buildPaperForecast(candles, slot, quote, {...specs, taker_fee_rate: null}).tradeAllowed, false);
const minimumBlocked = buildPaperForecast(candles, slot, quote, {...specs, min_notional_usdt: 20});
assert.equal(minimumBlocked.tradeAllowed, false);
assert.equal(minimumBlocked.noTradeReason, "POSITION_BELOW_CONTRACT_MINIMUM");

const active = {
  side: "LONG", filled_at: slot, stop_loss: 1998, take_profit: 2020
};
const ambiguous = findPaperBarrierTrigger(active, [{
  open_time: slot, open: 2005, high: 2022, low: 1997, close: 2010, volume: 100
}]);
assert.deepEqual(ambiguous, {reason: "SL", candleOpenTime: slot, ambiguous: true});
assert.equal(findPaperBarrierTrigger(active, [{
  open_time: slot, open: 2005, high: 2022, low: 2001, close: 2010, volume: 100
}]).reason, "TP");
assert.deepEqual(findPaperBarrierTrigger(active, [{
  open_time: slot + 60_000, open: 2005, high: 2010, low: 2001, close: 2008, volume: 100
}], slot + 120_000), {reason: "DATA_GAP", candleOpenTime: slot + 60_000, ambiguous: false});
assert.equal(findPaperBarrierTrigger(active, [], slot + 120_000).reason, "DATA_GAP",
  "an open trade with no closed M1 history after one minute must fail closed");
assert.equal(findPaperBarrierTrigger(active, [{
  open_time: slot, open: 2005, high: 2010, low: 2001, close: 2008, volume: 100
}], slot + 150_000).reason, "DATA_GAP",
  "a trailing gap after the last closed M1 candle must also fail closed");
// Entry inside a minute: ignore the candle that contains entry, even if its
// pre-entry high/low crosses both barriers. Start checking at the next full M1.
const intraMinuteEntry = {...active, filled_at: slot + 30_000, entry_observed_at: slot + 30_000};
assert.equal(findPaperBarrierTrigger(intraMinuteEntry, [{
  open_time: slot, open: 2005, high: 2025, low: 1990, close: 2010, volume: 100
}], slot + 60_000), null,
  "the candle containing entry must not trigger TP/SL using pre-entry movement");
assert.equal(findPaperBarrierTrigger(intraMinuteEntry, [
  {open_time: slot, open: 2005, high: 2025, low: 1990, close: 2010, volume: 100},
  {open_time: slot + 60_000, open: 2005, high: 2022, low: 2001, close: 2018, volume: 100}
], slot + 120_000).reason, "TP",
  "the first full candle after an intra-minute entry must be evaluated");
const clockSkewedEntry = {...active, filled_at: slot + 100, entry_observed_at: slot - 100};
assert.equal(findPaperBarrierTrigger(clockSkewedEntry, [{
  open_time: slot - 60_000, open: 2005, high: 2010, low: 2001, close: 2008, volume: 100
}], slot + 30_000), null,
  "M1 alignment must use the exchange quote timestamp, not the Worker clock");

// A delayed Worker cycle can accept a quote whose exchange timestamp is earlier
// than the actual paper-fill event. The candle already in progress at fill time
// must not trigger the position using pre-fill movement.
assert.equal(findPaperBarrierTrigger(clockSkewedEntry, [{
  open_time: slot, open: 2005, high: 2025, low: 1990, close: 2010, volume: 100
}], slot + 60_000), null,
  "a candle that began before the recorded fill must be excluded even if it began after the exchange quote timestamp");
assert.equal(findPaperBarrierTrigger(clockSkewedEntry, [
  {open_time: slot, open: 2005, high: 2025, low: 1990, close: 2010, volume: 100},
  {open_time: slot + 60_000, open: 2005, high: 2022, low: 2001, close: 2018, volume: 100}
], slot + 120_000).reason, "TP",
  "the first complete candle beginning after the recorded fill must be evaluated");
assert.equal(conservativePaperExitPrice(active, {bid: 2005, ask: 2005.1}, "SL"), 1998,
  "LONG stop fill must not be better than stop price");
assert.equal(conservativePaperExitPrice(active, {bid: 2025, ask: 2025.1}, "TP"), 2020,
  "LONG target fill must not be better than target price");
const shortActive = {side: "SHORT", stop_loss: 2020, take_profit: 1980};
assert.equal(conservativePaperExitPrice(shortActive, {bid: 2019.9, ask: 2020}, "SL"), 2020);
assert.equal(conservativePaperExitPrice(shortActive, {bid: 1979.9, ask: 1980}, "TP"), 1980);

const accounting = calculatePaperCloseAccounting({
  side: "LONG", contract_size: 10, quantity: 0.05,
  entry_price: 2000, taker_fee_rate: 0.0005, price_precision: 2
}, 2010, "TP", slot + 60_000);
assert.equal(accounting.grossPnlUsdt, 5);
assert.ok(Math.abs(accounting.feesUsdt - 1.0025) < 1e-10);
assert.ok(Math.abs(accounting.slippageUsdt - 0.01) < 1e-10);
assert.ok(Math.abs(accounting.netPnlUsdt - 3.9875) < 1e-10);
assert.equal(accounting.accountingModel, "linear_contract_one_tick_slippage_per_side");
assert.equal(accounting.reason, "TP");
for (const reason of ["TP", "SL", "TIME_EXIT", "DATA_GAP"]) {
  const outcome = calculatePaperCloseAccounting({
    side: "LONG", contract_size: 10, quantity: 0.05,
    entry_price: 2000, taker_fee_rate: 0.0005, price_precision: 2
  }, 2010, reason, slot + 60_000);
  assert.equal(outcome.reason, reason, reason + " must be preserved in the accounting result");
  assert.ok(Math.abs(outcome.netPnlUsdt -
    (outcome.grossPnlUsdt - outcome.feesUsdt - outcome.slippageUsdt)) < 1e-10);
}
const lowFee = calculatePaperCloseAccounting({
  side: "LONG", contract_size: 10, quantity: 0.05,
  entry_price: 2000, taker_fee_rate: 0, price_precision: 2
}, 2010, "TP", slot + 60_000);
const standardFee = accounting;
const highFee = calculatePaperCloseAccounting({
  side: "LONG", contract_size: 10, quantity: 0.05,
  entry_price: 2000, taker_fee_rate: 0.001, price_precision: 2
}, 2010, "TP", slot + 60_000);
assert.ok(lowFee.netPnlUsdt > standardFee.netPnlUsdt &&
  standardFee.netPnlUsdt > highFee.netPnlUsdt,
  "higher taker fees must monotonically reduce net PnL");
assert.equal(lowFee.slippageUsdt, standardFee.slippageUsdt);
assert.equal(standardFee.slippageUsdt, highFee.slippageUsdt,
  "fee sensitivity must not silently change the separate provisional slippage assumption");


const shortAccounting = calculatePaperCloseAccounting({
  side: "SHORT", contract_size: 10, quantity: 0.05,
  entry_price: 2000, taker_fee_rate: 0.0005, price_precision: 2
}, 1990, "TP", slot + 60_000);
assert.equal(shortAccounting.grossPnlUsdt, 5);
assert.ok(shortAccounting.netPnlUsdt > 0);
assert.throws(() => calculatePaperCloseAccounting({
  side: "SIDEWAYS", contract_size: 10, quantity: 0.05,
  entry_price: 2000, taker_fee_rate: 0.0005, price_precision: 2
}, 1990, "TP", slot + 60_000), /invalid_paper_close_accounting_input/);



for (const side of ["LONG", "SHORT"]) {
  for (const reason of ["TP", "SL", "TIME_EXIT", "DATA_GAP"]) {
    const entryPrice = 2000;
    const exitPrice = side === "LONG" ? 1990 : 2010;
    const result = calculatePaperCloseAccounting({
      side, contract_size: 10, quantity: 0.05,
      entry_price: entryPrice, taker_fee_rate: 0.0005, price_precision: 2
    }, exitPrice, reason, slot + 120_000);
    const expectedGross = (exitPrice - entryPrice) * (side === "LONG" ? 1 : -1) * 0.5;
    assert.equal(result.grossPnlUsdt, expectedGross,
      side + " " + reason + " gross PnL direction must be correct");
    assert.ok(Math.abs(result.costsUsdt - result.feesUsdt - result.slippageUsdt) < 1e-10,
      side + " " + reason + " costs must equal fees plus slippage");
    assert.ok(Math.abs(result.netPnlUsdt - result.grossPnlUsdt + result.costsUsdt) < 1e-10,
      side + " " + reason + " net PnL must deduct all execution costs");
    assert.equal(result.reason, reason);
  }
}

console.log("GOLD server-side paper-cycle tests passed.");

import { runScheduledCycle } from "./src/index.js";

const scheduleOrder = [];
const fakeDb = {
  prepare(sql) {
    scheduleOrder.push("prepare");
    assert.match(sql, /INSERT INTO collection_runs/);
    return {
      bind(...values) {
        scheduleOrder.push("bind");
        assert.equal(values[3], "error");
        return { async run() { scheduleOrder.push("error_logged"); } };
      }
    };
  }
};
await runScheduledCycle(
  { GOLD_RESEARCH_DB: fakeDb, GOLD_PAPER_ENGINE_ENABLED: "true" },
  1234,
  async () => { scheduleOrder.push("collect"); throw new Error("bingx_unavailable"); },
  async database => { assert.equal(database, fakeDb); scheduleOrder.push("paper_cycle"); },
  async database => { assert.equal(database, fakeDb); scheduleOrder.push("forecast_cycle"); }
);
assert.deepEqual(scheduleOrder, ["collect", "prepare", "bind", "error_logged", "forecast_cycle", "paper_cycle"],
  "forecast cycle and explicitly enabled paper lifecycle run after collection attempt");

const noDatabaseOrder = [];
await runScheduledCycle(
  {},
  1234,
  async () => { noDatabaseOrder.push("collect"); throw new Error("d1_binding_missing"); }
);
assert.deepEqual(noDatabaseOrder, ["collect"], "no D1 means no forecast or paper cycle");

const logFailureOrder = [];
const logFailureDb = {
  prepare(sql) {
    logFailureOrder.push("prepare_error_log");
    assert.match(sql, /INSERT INTO collection_runs/);
    return { bind() { return { async run() { logFailureOrder.push("error_log_failed"); throw new Error("d1_write_failed"); } }; } };
  }
};
const originalConsoleError = console.error;
console.error = () => {};
try {
  await runScheduledCycle(
    { GOLD_RESEARCH_DB: logFailureDb, GOLD_PAPER_ENGINE_ENABLED: "true" },
    5678,
    async () => { logFailureOrder.push("collect_failed"); throw new Error("bingx_unavailable"); },
    async database => { assert.equal(database, logFailureDb); logFailureOrder.push("paper_cycle_after_log_failure"); },
    async database => { assert.equal(database, logFailureDb); logFailureOrder.push("forecast_cycle"); }
  );
} finally { console.error = originalConsoleError; }
assert.deepEqual(logFailureOrder, [
  "collect_failed", "prepare_error_log", "error_log_failed", "forecast_cycle", "paper_cycle_after_log_failure"
], "D1 collection-error logging failure must not block forecast or paper lifecycle");

const paperFailureOrder = [];
const originalPaperConsoleError = console.error;
console.error = () => {};
try {
  await runScheduledCycle(
    { GOLD_RESEARCH_DB: {}, GOLD_PAPER_ENGINE_ENABLED: "true" },
    9012,
    async () => { paperFailureOrder.push("collect_success"); },
    async () => { paperFailureOrder.push("paper_cycle_failed"); throw new Error("paper_d1_batch_failed"); },
    async () => { paperFailureOrder.push("forecast_cycle"); }
  );
} finally { console.error = originalPaperConsoleError; }
assert.deepEqual(paperFailureOrder, ["collect_success", "forecast_cycle", "paper_cycle_failed"],
  "paper-cycle failures are contained after independent forecast generation");

const forecastOnlyOrder = [];
await runScheduledCycle(
  { GOLD_RESEARCH_DB: {}, GOLD_TELEGRAM_BOT_TOKEN: "" },
  3456,
  async () => { forecastOnlyOrder.push("collect"); },
  async () => { forecastOnlyOrder.push("paper_engine_should_not_run"); },
  async () => { forecastOnlyOrder.push("forecast_only"); }
);
assert.deepEqual(forecastOnlyOrder, ["collect", "forecast_only"],
  "the virtual paper engine must remain disabled by default while forecasts run");
