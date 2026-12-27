import assert from "node:assert/strict";
import { evaluateGoldStrategyCandidates } from "./strategy-candidates.mjs";

const M1=60_000,M5=300_000,slot=1_800_000_000_000;
const m1=Array.from({length:55},(_,i)=>{
  const open_time=slot-(55-i)*M1,base=4050+i*.01;
  return {open_time,open:base-.08,high:base+.05,low:base-.12,close:base,volume:10};
});
m1[53]={...m1[53],open:4050.10,high:4050.25,low:4050.00,close:4050.20};
m1[54]={...m1[54],open:4050.22,high:4050.65,low:4050.18,close:4050.58};

function regime(name="TREND_UP"){return {eligible:true,regime:name,decisionAt:slot,modelVersion:"fixture"};}
function baseM5(){
  return Array.from({length:55},(_,i)=>{
    const open_time=slot-(55-i)*M5,close=4000+i*.1;
    return {open_time,open:close-.08,high:close+.16,low:close-.16,close,volume:100};
  });
}
function evaluate(candlesM5,kind="TREND_UP",candlesM1=m1){
  return evaluateGoldStrategyCandidates({decisionAt:slot,regime:regime(kind),candlesM1,candlesM5});
}

// TREND_PULLBACK: H1/M15 regime is supplied separately; M5 pullback and M1 resumption are required.
const trend=baseM5();
const closeSeries=trend.map(c=>c.close);
const k=2/21;let ema20=closeSeries.slice(0,20).reduce((a,b)=>a+b,0)/20;
for(let i=20;i<closeSeries.length-1;i++)ema20=closeSeries[i]*k+ema20*(1-k);
const last=trend.at(-1),pullbackClose=ema20+.05;
trend[54]={open_time:last.open_time,open:ema20+.30,high:ema20+.38,low:ema20-.08,close:pullbackClose,volume:100};
const trendResult=evaluate(trend,"TREND_UP");
assert.equal(trendResult.ok,true);
assert.ok(trendResult.candidates.some(x=>x.family==="TREND_PULLBACK"&&x.side==="LONG"),
  "aligned trend pullback plus M1 continuation should be discovered");

// A closed breakout followed by a successful retest is a distinct setup family.
const breakout=baseM5();
const prior=breakout.slice(-22,-2),priorHigh=Math.max(...prior.map(x=>x.high));
breakout[53]={...breakout[53],open:priorHigh-.1,low:priorHigh-.2,high:priorHigh+1.5,close:priorHigh+1.2};
breakout[54]={...breakout[54],open:priorHigh+.7,low:priorHigh-.05,high:priorHigh+.9,close:priorHigh+.35};
const breakoutResult=evaluate(breakout,"RANGE");
assert.ok(breakoutResult.candidates.some(x=>x.family==="BREAKOUT_RETEST"&&x.side==="LONG"),
  "breakout then retest should be discovered independently");

// Range mean reversion only runs when the regime classifier reports RANGE.
const range=baseM5(),priorRange=range.slice(-21,-1),rangeLow=Math.min(...priorRange.map(x=>x.low));
range[54]={...range[54],open:rangeLow+.20,low:rangeLow-.05,high:rangeLow+.38,close:rangeLow+.30};
const rangeResult=evaluate(range,"RANGE");
assert.ok(rangeResult.candidates.some(x=>x.family==="RANGE_MEAN_REVERSION"&&x.side==="LONG"),
  "range-edge rejection plus M1 confirmation should be discovered");
assert.equal(evaluate(range,"TREND_UP").candidates.some(x=>x.family==="RANGE_MEAN_REVERSION"),false,
  "mean reversion must not run in a trend regime");

// Uncertain and high-volatility regimes cannot manufacture a directional strategy candidate.
assert.equal(evaluate(range,"UNCERTAIN").ok,false);
assert.equal(evaluate(range,"HIGH_VOLATILITY").candidates.length,0);

// No look-ahead: adding a future candle cannot alter the decision made at this slot.
const future=[...range,{...range.at(-1),open_time:slot}];
assert.deepEqual(evaluate(future,"RANGE"),rangeResult);

// Gaps and duplicate timestamps fail closed rather than being interpolated.
const gap=range.filter((_,i)=>i!==30);
assert.equal(evaluate(gap,"RANGE").reason,"M5_GAPPED_OR_DUPLICATE_HISTORY");
const duplicate=range.map((x,i)=>i===54?{...x,open_time:range[53].open_time}:x);
assert.equal(evaluate(duplicate,"RANGE").reason,"M5_GAPPED_OR_DUPLICATE_HISTORY");

// A candidate is not an entry permission and contains no execution levels or PnL.
for(const c of [...trendResult.candidates,...breakoutResult.candidates,...rangeResult.candidates]){
  assert.equal(c.mode,"RESEARCH_CANDIDATE_ONLY");
  assert.equal("takeProfit" in c,false);
  assert.equal("stopLoss" in c,false);
  assert.equal("tradeAllowed" in c,false);
}
console.log("GOLD strategy candidate tests passed: trend pullback, breakout retest, range mean reversion, regime routing, no look-ahead and gap rejection.");
