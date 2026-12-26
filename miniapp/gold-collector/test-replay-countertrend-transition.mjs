import assert from "node:assert/strict";
import { replayCountertrend } from "./research/replay-countertrend-transition.mjs";
const start=1_800_000_000_000;
const rows=Array.from({length:50},(_,i)=>({openTime:start+i*60_000,open:100,high:100.02,low:99.98,close:100,volume:100}));
// Five falling bars create countertrend context; a modest bullish reclaim precedes a later threshold crossing.
for(let i=20;i<25;i++){const close=100-(i-19)*0.012;rows[i]={...rows[i],open:close+0.004,high:close+0.008,low:close-0.008,close};}
rows[25]={...rows[25],open:99.946,high:99.968,low:99.944,close:99.967};
rows[26]={...rows[26],open:99.980,high:100.13,low:99.975,close:100.12};
const report=replayCountertrend({symbol:"GOLD",candlePriceType:"LAST_PRICE",candles:rows});
assert.equal(report.bySide.LONG.episodes,1);
assert.ok(report.bySide.LONG.addonEarly>=1);
assert.equal(report.bySide.LONG.combinedEarly,1);
assert.equal(report.chronologicalBlocks.length,3);
assert.ok(report.candidateExcursions.LONG.fiveMinuteClusters>=1);
assert.ok(Number.isFinite(report.bySide.LONG.combinedTrueMissedPct));
assert.ok(Number.isFinite(report.bySide.LONG.combinedNotEarlyPct));
console.log("replay-countertrend-transition: all tests passed");
