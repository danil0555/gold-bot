import assert from "node:assert/strict";
import { replayGoldStrategyCandidates } from "./strategy-replay.mjs";

const slot=1_800_000_000_000,M1=60_000,M5=300_000;
const m1=Array.from({length:55},(_,i)=>{
  const open_time=slot-(55-i)*M1,base=4050+i*.01;
  return {open_time,open:base-.08,high:base+.05,low:base-.12,close:base,volume:10};
});
m1[53]={...m1[53],open:4050.10,high:4050.25,low:4050.00,close:4050.20};
m1[54]={...m1[54],open:4050.22,high:4050.65,low:4050.18,close:4050.58};
const m5=Array.from({length:55},(_,i)=>{
  const open_time=slot-(55-i)*M5,close=4000+i*.1;
  return {open_time,open:close-.08,high:close+.16,low:close-.16,close,volume:100};
});
const k=2/21,closes=m5.map(x=>x.close);let ema20=closes.slice(0,20).reduce((a,b)=>a+b,0)/20;
for(let i=20;i<closes.length-1;i++)ema20=closes[i]*k+ema20*(1-k);
const last=m5.at(-1);
m5[54]={open_time:last.open_time,open:ema20+.30,high:ema20+.38,low:ema20-.08,close:ema20+.05,volume:100};
const regime={eligible:true,regime:"TREND_UP",decisionAt:slot,modelVersion:"gold-market-regime-v1",
  features:{h1:{emaFast:2,emaSlow:1,ema200:1,adx:25,plusDi:30,minusDi:10},
    m15:{emaFast:2,emaSlow:1,adx:22,plusDi:25,minusDi:12}}};
const netOutcome={eligibleForTraining:true,executionModel:"TOP_OF_BOOK_MARKOUT_PROXY",
  outcome:{status:"RESOLVED",costsComplete:true,decisionAt:slot,evaluatedAt:slot+30_000,windowStartAt:slot+30_000,windowEndAt:slot+930_000,horizonMs:900_000,
    entryCapturedAt:slot+30_000,targetExitAt:slot+930_000,exitCapturedAt:slot+930_000,
    netLongBps:6,netShortBps:-5,outcomeSchemaVersion:"gold-net-outcome-v1",
    sourceRefs:Array.from({length:5},(_,i)=>({sourceId:"capture-"+i,sourceType:"fixture"}))}};
const decision={decisionAt:slot,regime,candlesM1:m1,candlesM5:m5,netOutcome,
  incumbent:{modelVersion:"gold-shadow-ema-atr-v1",decisionAt:slot,side:"SHORT"}};
const result=replayGoldStrategyCandidates([decision]);
assert.equal(result.metricType,"OVERLAPPING_FIXED_HORIZON_NET_MARKOUTS_NOT_TRADE_PNL");
assert.equal(result.horizonMs,900_000);
const mismatchedHorizon=replayGoldStrategyCandidates([{...decision,netOutcome:{...netOutcome,outcome:{...netOutcome.outcome,horizonMs:300_000}}}]);
assert.equal(mismatchedHorizon.candidateRows.length,0);
assert.equal(mismatchedHorizon.unresolved[0].reason,"NET_LABEL_INELIGIBLE_OR_INCOMPLETE");
const badExitTiming=replayGoldStrategyCandidates([{...decision,netOutcome:{...netOutcome,outcome:{...netOutcome.outcome,targetExitAt:slot+600_000}}}]);
assert.equal(badExitTiming.candidateRows.length,0);
assert.equal(badExitTiming.unresolved[0].reason,"NET_LABEL_INELIGIBLE_OR_INCOMPLETE");
const wrongDecisionLabel=replayGoldStrategyCandidates([{...decision,netOutcome:{...netOutcome,outcome:{...netOutcome.outcome,decisionAt:slot-5*M5}}}]);
assert.equal(wrongDecisionLabel.candidateRows.length,0);
assert.equal(wrongDecisionLabel.unresolved[0].reason,"NET_LABEL_INELIGIBLE_OR_INCOMPLETE");
assert.throws(()=>replayGoldStrategyCandidates([decision],{horizonMs:0}),/INVALID_FIXED_HORIZON/);
assert.equal(result.candidateRows.length,1);
assert.equal(result.candidateRows[0].family,"TREND_PULLBACK");
assert.equal(result.candidateRows[0].side,"LONG");
assert.equal(result.candidateRows[0].netMarkoutBps,6);
assert.equal(result.candidateRows[0].incumbentNetMarkoutBps,-5);
assert.equal(result.candidateRows[0].differenceVsIncumbentBps,11);
assert.equal(result.summary[0].candidateCount,1);
assert.equal(result.portfolioPnl,null);
assert.equal(result.drawdown,null);
assert.equal(result.profitFactor,null);

// Incomplete fee/funding/provenance evidence remains unresolved, never zero-cost.
const incomplete=replayGoldStrategyCandidates([{...decision,netOutcome:{eligibleForTraining:false,errors:["FUNDING_COVERAGE_INCOMPLETE"]}}]);
assert.equal(incomplete.candidateRows.length,0);
assert.equal(incomplete.unresolved.length,1);
assert.equal(incomplete.unresolved[0].reason,"FUNDING_COVERAGE_INCOMPLETE");

// The incumbent comparator is omitted unless it is the exact frozen model at the same decision time.
const noBaseline=replayGoldStrategyCandidates([{...decision,incumbent:{modelVersion:"other",decisionAt:slot,side:"SHORT"}}]);
assert.equal(noBaseline.candidateRows[0].incumbentNetMarkoutBps,null);
assert.equal(noBaseline.candidateRows[0].differenceVsIncumbentBps,null);

// Duplicate or out-of-order decisions are rejected.
assert.throws(()=>replayGoldStrategyCandidates([decision,decision]),/UNIQUE_CHRONOLOGICAL/);
console.log("GOLD candidate replay tests passed: net Bid/Ask markout labels, frozen incumbent comparison, unresolved costs, and no portfolio-PnL claims.");
