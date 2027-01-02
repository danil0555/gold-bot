import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { detectMovementCandidates } from "./movement-detector.mjs";
import { calculateBookPressure, detectLiquiditySweep } from "./market-behavior.mjs";

const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
const app = await readFile(new URL("./gold.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

const minute = Date.UTC(2026, 0, 1, 0, 0, 0);
function impulseCandles(side) {
  const rows = Array.from({ length: 60 }, (_, i) => ({
    open_time: minute + i * 60_000, open: 100, high: 100.5,
    low: 99.5, close: 100, volume: 10
  }));
  rows[59] = side === "LONG"
    ? { open_time: minute + 59 * 60_000, open: 100, high: 104, low: 99.5, close: 103.8, volume: 0 }
    : { open_time: minute + 59 * 60_000, open: 100, high: 100.5, low: 96, close: 96.2, volume: 0 };
  return detectMovementCandidates(rows);
}
const longEvents = impulseCandles("LONG");
const shortEvents = impulseCandles("SHORT");
assert.ok(longEvents.some(event => event.family === "IMPULSE_EXPANSION" && event.side === "LONG"));
assert.ok(longEvents.some(event => event.family === "RANGE_BREAKOUT" && event.side === "LONG"));
assert.ok(shortEvents.some(event => event.family === "IMPULSE_EXPANSION" && event.side === "SHORT"));
assert.ok(shortEvents.some(event => event.family === "RANGE_BREAKOUT" && event.side === "SHORT"));
assert.ok(longEvents.every(event => event.volumeRatio === 0 && event.volumeEvidence === "OBSERVED_DIAGNOSTIC_ONLY"), "zero volume must remain diagnostic and must not hide price events");

function flatCandles() {
  return Array.from({ length: 60 }, (_, i) => ({
    open_time: minute + i * 60_000, open: 100, high: 100.5,
    low: 99.5, close: 100, volume: 10
  }));
}
const failedUp = flatCandles();
failedUp[59] = { open_time: minute + 59 * 60_000, open: 100, high: 101.2, low: 99.5, close: 100.4, volume: 10 };
assert.ok(detectMovementCandidates(failedUp).some(event =>
  event.family === "FAILED_BREAKOUT_REVERSAL" && event.side === "SHORT"
), "rejected upper breakout must remain visible as a SHORT observation");

const failedDown = flatCandles();
failedDown[59] = { open_time: minute + 59 * 60_000, open: 100, high: 100.5, low: 98.8, close: 99.6, volume: 10 };
assert.ok(detectMovementCandidates(failedDown).some(event =>
  event.family === "FAILED_BREAKOUT_REVERSAL" && event.side === "LONG"
), "reclaimed lower breakout must remain visible as a LONG observation");

const compressed = flatCandles();
for (let i = 54; i <= 58; i++) {
  const close = 100.35 + (i - 54) * 0.01;
  compressed[i] = {
    open_time: minute + i * 60_000, open: close - 0.02,
    high: 100.5, low: 100.3, close, volume: 10
  };
}
compressed[59] = {
  open_time: minute + 59 * 60_000, open: 100.42,
  high: 100.49, low: 100.35, close: 100.45, volume: 10
};
assert.ok(detectMovementCandidates(compressed).some(event =>
  event.family === "PRE_BREAKOUT_COMPRESSION" && event.side === "LONG"
), "compressed price action pressing the upper boundary must remain visible");

assert.throws(() => detectMovementCandidates([
  ...flatCandles().slice(0, 30),
  { ...flatCandles()[30], open_time: minute + 31 * 60_000 }
]), /gapped_or_unsorted/, "detector must fail closed on missing M1 minutes");

const markets = ["NCCOGOLD2USD-USDT", "SOL-USDT", "SUI-USDT", "ETH-USDT"];
for (const symbol of markets) {
  assert.ok(html.includes('value="' + symbol + '"'), "market selector missing " + symbol);
  assert.ok(app.includes('"' + symbol + '"') || app.includes("CONTRACT_SYMBOL"), "frontend market allowlist missing " + symbol);
}
assert.match(app, /const path=isGold\?"\/api\/v1\/gold\/klines/);
assert.match(app, /"\/api\/v1\/klines\?symbol="/);
assert.match(app, /get\(isGold\?"\/api\/v1\/gold\/depth/);
assert.match(app, /"\/api\/v1\/depth\?symbol="/);
assert.match(app, /marketId!==marketRequestId/);
assert.match(app, /requestedSymbol!==activeSymbol/);
assert.match(app, /detectMovementCandidates\(contiguous\)/);
assert.ok(app.includes("./movement-detector.mjs"), "shared movement detector must be imported by the Mini App");
assert.match(app, /if\(!isGoldMarket\(\)\).*Криптопрогнозы не выпускаются/s);
assert.match(app, /if\(!isGoldMarket\(\)\|\|!PAPER_API/);
assert.match(worker, /const ALLOWED = new Set\(\[[^\]]*"SOL-USDT"[^\]]*"SUI-USDT"[^\]]*\]\)/);
assert.match(worker, /if\(url\.pathname==="\/api\/v1\/klines"\)/);
assert.match(worker, /if\(url\.pathname==="\/api\/v1\/depth"\)/);
console.log("Multi-market Mini App integration contract OK: GOLD control, SOL/SUI candidates, ETH control; crypto forecast isolation and read-only routes verified.");

const behaviorNow = Date.UTC(2027, 0, 2, 12, 0, 0);
const depthSnapshot = {
  observed_at: new Date(behaviorNow).toISOString(),
  bids: Array.from({ length: 20 }, (_, i) => [100 - i * 0.1, 10]),
  asks: Array.from({ length: 20 }, (_, i) => [100.2 + i * 0.1, 5])
};
const bookPressure = calculateBookPressure(depthSnapshot, { now: behaviorNow });
assert.equal(bookPressure.available, true);
assert.ok(bookPressure.imbalance5 > 0 && bookPressure.imbalance20 > 0);
assert.ok(Number.isFinite(bookPressure.micropriceOffsetBps));
assert.equal(calculateBookPressure(depthSnapshot, { now: behaviorNow + 20_000 }).available, false,
  "stale depth must fail closed");

const sweepStart = behaviorNow - 21 * 60_000;
const sweepCandles = Array.from({ length: 21 }, (_, i) => ({
  time: sweepStart + i * 60_000, open: 100, high: 100.5, low: 99.5, close: 100
}));
sweepCandles[20] = {
  time: sweepStart + 20 * 60_000, open: 100, high: 101.5, low: 99.8, close: 100.2
};
const upperSweep = detectLiquiditySweep(sweepCandles, { now: behaviorNow, lookback: 20 });
assert.equal(upperSweep.available, true);
assert.equal(upperSweep.candidates[0]?.type, "UPPER_SWEEP_RECLAIM_CANDIDATE");
assert.equal(upperSweep.candidates[0]?.side, "SHORT");
assert.ok(upperSweep.candidates[0].overshootAtr > 0);

const lowerSweepCandles = sweepCandles.map(row => ({ ...row }));
lowerSweepCandles[20] = {
  time: sweepStart + 20 * 60_000, open: 100, high: 100.2, low: 98.5, close: 99.8
};
const lowerSweep = detectLiquiditySweep(lowerSweepCandles, { now: behaviorNow, lookback: 20 });
assert.equal(lowerSweep.candidates[0]?.type, "LOWER_SWEEP_RECLAIM_CANDIDATE");
assert.equal(lowerSweep.candidates[0]?.side, "LONG");

const gappedSweep = sweepCandles.map(row => ({ ...row }));
gappedSweep[10].time += 60_000;
assert.equal(detectLiquiditySweep(gappedSweep, { now: behaviorNow, lookback: 20 }).reason, "GAPPED_HISTORY");
assert.ok(html.includes('id="market-behavior"'), "market behavior panel must be present");
assert.ok(app.includes("./market-behavior.mjs"), "read-only behavior module must be loaded");

assert.ok(app.includes('"/api/v1/trades?symbol="'), "Mini App should request the existing public trade tape for supported crypto markets");
assert.match(app, /const path=isGold\?"\/api\/v1\/gold\/trades\?limit=100":/, "GOLD must use its dedicated fixed-symbol trade route");
assert.match(worker, /if\(url\.pathname==="\/api\/v1\/gold\/trades"\)/, "market proxy must expose the dedicated GOLD trades route");
assert.match(worker, /quoteQty=Number\(row\.quoteQty\)/, "GOLD CVD must use explicit quote-currency notional");
assert.match(worker, /!Number\.isFinite\(quoteQty\)\|\|quoteQty<=0/, "GOLD trades without valid quoteQty must fail closed");
assert.match(worker, /if\(url\.pathname==="\/api\/v1\/trades"\)/, "generic crypto trade route must remain available");
