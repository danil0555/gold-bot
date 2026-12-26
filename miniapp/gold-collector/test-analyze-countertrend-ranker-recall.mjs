import assert from "node:assert/strict";
import {analyzeCountertrendRankerRecall} from "./research/analyze-countertrend-ranker-recall.mjs";
const start=1_800_000_000_000;
const rows=Array.from({length:90},(_,i)=>({openTime:start+i*60_000,open:100,high:100.02,low:99.98,close:100,volume:100}));
for(let i=20;i<25;i++){const close=100-(i-19)*.012;rows[i]={...rows[i],open:close+.004,high:close+.008,low:close-.008,close};}
rows[25]={...rows[25],open:99.946,high:99.968,low:99.944,close:99.967};
rows[26]={...rows[26],open:99.98,high:100.13,low:99.975,close:100.12};
const report=analyzeCountertrendRankerRecall({symbol:"GOLD",candles:rows});
assert.equal(report.method,"PAST_ONLY_SCORE_COHORT_STRICT_RESCUE_RETENTION");
assert.ok(report.rawRankedCandidates>=1);
assert.ok(report.byPolicy.ALL_DEDUPED.overall.candidates>=1);
assert.equal(report.byPolicy.ALL_DEDUPED.overall.strictRescueRetentionPct,report.allDedupedStrictRescues?100:null);
assert.deepEqual(Object.keys(report.byPolicy.TOP_25_PERCENT.bySide),["LONG","SHORT"]);
assert.ok(report.byPolicy.ALL_DEDUPED.bySide.LONG.candidates>=0);
assert.ok(report.byPolicy.ALL_DEDUPED.bySide.SHORT.candidates>=0);
for(const name of ["ALL_DEDUPED","TOP_75_PERCENT","TOP_50_PERCENT","TOP_25_PERCENT"]){
 const x=report.byPolicy[name].overall;
 assert.ok(x.candidatesPerObservedHour>=0);
 assert.ok(x.strictRescues<=x.baseMissed);
 assert.ok(x.remainingTrueMisses>=0);
}
assert.ok(report.byPolicy.TOP_75_PERCENT.overall.candidates>=report.byPolicy.TOP_50_PERCENT.overall.candidates);
assert.ok(report.byPolicy.TOP_50_PERCENT.overall.candidates>=report.byPolicy.TOP_25_PERCENT.overall.candidates);
console.log("analyze-countertrend-ranker-recall: all tests passed");
