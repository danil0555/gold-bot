import assert from "node:assert/strict";
import {analyzeCountertrendRanker} from "./research/analyze-countertrend-ranker.mjs";
const start=1_800_000_000_000;
const rows=Array.from({length:80},(_,i)=>({openTime:start+i*60_000,open:100,high:100.02,low:99.98,close:100,volume:100}));
for(let i=20;i<25;i++){const close=100-(i-19)*.012;rows[i]={...rows[i],open:close+.004,high:close+.008,low:close-.008,close};}
rows[25]={...rows[25],open:99.946,high:99.968,low:99.944,close:99.967};
rows[45]={...rows[45],open:100.05,high:100.07,low:100.01,close:100.015};
const report=analyzeCountertrendRanker({symbol:"GOLD",candles:rows});
assert.ok(report.rawCandidates>=1);
assert.ok(report.dedupedCandidates>=1);
assert.equal(report.policies.length,4);
assert.ok(report.policies.every(x=>Number.isFinite(x.candidatesPerObservedHour)));
assert.ok(report.policies.every(x=>x.candidates>0));
assert.ok(report.policies.every(x=>Number.isFinite(x.medianMfeBps)&&Number.isFinite(x.medianMaeBps)));
assert.ok(report.policies.every(x=>x.mfeAtLeast5Bps>0));
assert.ok(report.policies.every(x=>x.mfe10RatePct>=0&&x.mae5RatePct>=0));
console.log("analyze-countertrend-ranker: all tests passed");
