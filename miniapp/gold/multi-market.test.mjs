import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { detectMovementCandidates } from "./movement-detector.mjs";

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
