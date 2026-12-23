import assert from "node:assert/strict";
import { replayGoldScalper, validateReplayFixture, calculateNetProfitFactor, calculateCostSensitivity } from "./replay-paper-history.mjs";

const slot = 1_800_000_000_000;
const candlesM1 = Array.from({length:80}, (_,i) => {
  const open = 2000 + i * 0.2;
  const close = open + 0.2;
  return { open_time: slot - 80 * 60_000 + i * 60_000,
    open, high: close + 0.1, low: open - 0.1, close, volume: 100 + i };
});
// This candle contains the intra-minute entry and deliberately crosses both
// barriers. It must not be used to close the position.
candlesM1.push(
  {open_time:slot, open:2016.0, high:2020, low:2010, close:2016.2, volume:200},
  {open_time:slot+60_000, open:2016.2, high:2025, low:2016.1, close:2016.8, volume:220},
  {open_time:slot+120_000, open:2016.8, high:2025, low:2016.7, close:2017.2, volume:230}
);
const candlesM5 = [
  {open_time:slot-600_000, open:2015, high:2016, low:2014, close:2015.5, volume:500},
  {open_time:slot-300_000, open:2015.5, high:2017, low:2015, close:2016.0, volume:550}
];
const fixture = {
  schemaVersion:1, symbol:"NCCOGOLD2USD-USDT", replayEnd:slot+240_000,
  contractSpecs:{contract_size:1,quantity_precision:3,price_precision:2,
    taker_fee_rate:0.0005,min_quantity:0.001,min_notional_usdt:5,collected_at:slot},
  candlesM1, candlesM5,
  quotes:[
    {bid:2015.99,ask:2016.00,observed_at:slot+30_000,collected_at:slot+30_100},
    {bid:2015.99,ask:2016.00,observed_at:slot+60_000,collected_at:slot+60_100},
    {bid:2016.49,ask:2016.50,observed_at:slot+120_000,collected_at:slot+120_100},
    {bid:2017.19,ask:2017.20,observed_at:slot+180_000,collected_at:slot+180_100}
  ]
};

// Profit factor is defined only when at least one net loss exists.
assert.equal(calculateNetProfitFactor([]), null, "no closed trades must produce null, not zero or Infinity");
assert.equal(calculateNetProfitFactor([{status:"PENDING_ENTRY",netPnlUsdt:5}]), null,
  "unclosed trades must not enter profit-factor statistics");
assert.equal(calculateNetProfitFactor([{status:"CLOSED",netPnlUsdt:5}]), null,
  "no net losses means profit factor is undefined, not Infinity");
assert.equal(calculateNetProfitFactor([{status:"CLOSED",netPnlUsdt:-2}]), 0,
  "no net wins with realized losses has a zero profit factor");
assert.equal(calculateNetProfitFactor([
  {status:"CLOSED",netPnlUsdt:3}, {status:"CLOSED",netPnlUsdt:-1},
  {status:"CLOSED",netPnlUsdt:0}
]), 3, "breakeven trades do not change the profit/loss ratio");
assert.throws(() => calculateNetProfitFactor([{status:"CLOSED",netPnlUsdt:NaN}]), /net PnL must be finite/);
assert.throws(() => calculateNetProfitFactor([{status:"CLOSED",netPnlUsdt:null}]), /net PnL must be finite/);
assert.throws(() => calculateNetProfitFactor([{status:"CLOSED",netPnlUsdt:"2"}]), /net PnL must be finite/);

assert.equal(validateReplayFixture(fixture).end, fixture.replayEnd);
const result = replayGoldScalper(fixture);
assert.equal(result.forecastCount,1);
assert.equal(result.closedTrades,1);
assert.equal(result.unresolvedTrades,0);
assert.equal(result.trades[0].status,"CLOSED");
assert.equal(result.trades[0].exitReason,"TP",
  "the first complete M1 candle beginning after the recorded entry fill should trigger TP");
assert.equal(result.trades[0].ambiguousBarrier,false,
  "the pre-entry candle crossing both barriers must be excluded");
assert.equal(result.executionEvidence,"RECORDED_ONE_MINUTE_BID_ASK_SNAPSHOT_PROXY");
assert.ok(result.trades[0].grossPnlUsdt > 0);
assert.ok(result.trades[0].netPnlUsdt < 0,
  "fees and provisional slippage can exceed a small gross target; report net loss rather than gross TP success");
assert.ok(Math.abs(result.trades[0].netPnlUsdt - (result.trades[0].grossPnlUsdt - result.trades[0].costsUsdt)) < 1e-10);
assert.equal(result.costSensitivity.length, 6);
assert.equal(result.costSensitivity[0].id, "BASE");
assert.ok(result.costSensitivity[1].netPnlUsdt < result.costSensitivity[0].netPnlUsdt,
  "higher fees must not improve net PnL");
assert.ok(result.costSensitivity[2].netPnlUsdt < result.costSensitivity[1].netPnlUsdt,
  "doubling fees must worsen or preserve net PnL");
assert.ok(result.costSensitivity[3].netPnlUsdt < result.costSensitivity[0].netPnlUsdt,
  "two ticks per side must cost more than one");
assert.ok(result.costSensitivity[4].netPnlUsdt < result.costSensitivity[3].netPnlUsdt,
  "three ticks per side must cost more than two");
assert.ok(result.costSensitivity[5].netPnlUsdt < result.costSensitivity[4].netPnlUsdt,
  "combined stress scenario must be the most conservative");
assert.throws(() => calculateCostSensitivity([], {taker_fee_rate:-1,price_precision:2}),
  /invalid_cost_sensitivity_inputs/);


assert.throws(() => validateReplayFixture({...fixture,symbol:"BTC-USDT"}), /unsupported replay symbol/);
assert.throws(() => validateReplayFixture({...fixture,candlesM1:Array(12_001).fill(candlesM1[0])}),
  /M1 rows must be between/);
assert.throws(() => validateReplayFixture({...fixture,contractSpecs:{...fixture.contractSpecs,taker_fee_rate:null}}),
  /complete non-null contract specs/);
assert.throws(() => validateReplayFixture({...fixture,quotes:[{...fixture.quotes[0],observed_at:null}]}),
  /non-null integer milliseconds/);
assert.throws(() => validateReplayFixture({...fixture,quotes:[...fixture.quotes,...fixture.quotes]}), /unique and chronological/);
assert.throws(() => validateReplayFixture({...fixture,quotes:[
  fixture.quotes[0], {...fixture.quotes[1],observed_at:slot+20_000},
  {...fixture.quotes[2],observed_at:slot+10_000}
]}), /exchange timestamps must be chronological/);
assert.throws(() => validateReplayFixture({...fixture,candlesM1:[...fixture.candlesM1].reverse()}), /chronological/);

const pendingFixture = {
  ...fixture,
  replayEnd: slot + 90_000,
  candlesM1: candlesM1.slice(0, 81),
  quotes: fixture.quotes.slice(0, 1)
};
const pending = replayGoldScalper(pendingFixture);
assert.equal(pending.pendingEntries, 1,
  "a replay ending before the entry window expires must preserve a pending, unresolved forecast");
assert.equal(pending.forecasts[0].status, "PENDING_UNRESOLVED");
assert.throws(() => validateReplayFixture({...fixture,quotes:[...fixture.quotes,
  {bid:2016,ask:2016.01,observed_at:slot+240_000,collected_at:slot+240_100}]}),
  /after replayEnd/);
assert.throws(() => validateReplayFixture({...fixture,candlesM5:[...candlesM5,
  {open_time:slot,open:2016,high:2017,low:2015,close:2016.5,volume:600}]}),
  /unfinished or future M5/);



const overlapCandles = [
  ...candlesM1.slice(0,80),
  {open_time:slot,open:2016.0,high:2016.2,low:2015.9,close:2016.1,volume:200},
  {open_time:slot+60_000,open:2016.1,high:2016.2,low:2016.0,close:2016.1,volume:201},
  {open_time:slot+120_000,open:2016.1,high:2016.2,low:2016.0,close:2016.1,volume:202},
  {open_time:slot+180_000,open:2016.1,high:2016.2,low:2016.0,close:2016.1,volume:203},
  {open_time:slot+240_000,open:2016.1,high:2017.0,low:2016.0,close:2016.8,volume:204},
  {open_time:slot+300_000,open:2016.8,high:2025,low:2016.6,close:2016.7,volume:205},
  {open_time:slot+360_000,open:2016.7,high:2016.9,low:2016.6,close:2016.8,volume:206}
];
const overlapFixture = {
  ...fixture, replayEnd:slot+480_000, candlesM1:overlapCandles,
  candlesM5:[
    {open_time:slot-600_000,open:2015,high:2016,low:2014,close:2015.5,volume:500},
    {open_time:slot-300_000,open:2015.5,high:2017,low:2015,close:2016,volume:550},
    {open_time:slot,open:2016,high:2017,low:2015,close:2016.5,volume:600}
  ],
  quotes:[
    {bid:2015.99,ask:2016.00,observed_at:slot+30_000,collected_at:slot+30_100},
    {bid:2015.99,ask:2016.00,observed_at:slot+240_000,collected_at:slot+240_100},
    {bid:2016.49,ask:2016.50,observed_at:slot+330_000,collected_at:slot+330_100},
    {bid:2016.49,ask:2016.50,observed_at:slot+390_000,collected_at:slot+390_100}
  ]
};
const overlap = replayGoldScalper(overlapFixture);
assert.equal(overlap.forecastCount,2);
assert.equal(overlap.closedTrades,1);
assert.equal(overlap.forecasts[1].status,"OBSERVATION_ONLY",
  "a new five-minute forecast before the recorded exit snapshot must not open another trade");

console.log("GOLD historical replay tests passed.");
