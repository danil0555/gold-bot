import assert from "node:assert/strict";
import {createDirectionalForecast,resolveDirectionalForecasts,summarizeForecasts,forecastSlot,directionFromScore} from "./forecast-stream.js";
assert.equal(directionFromScore(0.001),"LONG");
assert.equal(directionFromScore(-0.001),"SHORT");
assert.equal(directionFromScore(0),"NEUTRAL");
assert.equal(directionFromScore(Number.NaN),"NEUTRAL");
const store=new Map();
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const slot=forecastSlot(1_800_000_123_000);
const base=slot-80*60_000;
const history=Array.from({length:80},(_,i)=>{const close=2000+i*.3;return {time:base+i*60_000,open:close-.1,high:close+.25,low:close-.25,close,volume:100+i};});
const result=createDirectionalForecast({candles:history,analysis:null,now:slot+1000,storage});
assert.equal(result.ok,true);
assert.equal(result.created,true);
assert.equal(result.forecast.createdAt,slot);
assert.equal(result.forecast.expiresAt,slot+300_000);
assert.equal(result.forecast.horizonMinutes,5);
assert.equal(result.forecast.side,"LONG");
assert.equal(createDirectionalForecast({candles:history,now:slot+31_000,storage}).reason,"MISSED_FORECAST_BOUNDARY");
assert.equal(result.forecast.execution,"NOT_SIMULATED");
assert.equal(result.forecast.mode,"SHADOW_TEST_ONLY");
const duplicate=createDirectionalForecast({candles:history,analysis:null,now:slot+20_000,storage});
assert.equal(duplicate.created,false);
assert.equal(duplicate.forecast.id,result.forecast.id);
const future=Array.from({length:5},(_,i)=>{const open=2025.5+i*.1,close=open+.1;return {time:slot+i*60_000,open,high:close+.1,low:open-.1,close,volume:200};});
const resolved=resolveDirectionalForecasts({candles:[...history,...future],now:slot+330_000,storage});
assert.equal(resolved.changed,true);
assert.equal(resolved.rows[0].status,"RESOLVED");
assert.equal(resolved.rows[0].outcomeReason,"TP");
assert.equal(resolved.rows[0].resolvedAt,slot+60_000);
assert.equal(summarizeForecasts(resolved.rows).resolved,1);
assert.equal(summarizeForecasts(resolved.rows).unresolvedDataGaps,0);
assert.equal(summarizeForecasts(resolved.rows).localOnly,true);
assert.equal(createDirectionalForecast({candles:[...history,...future],now:slot+301_000,storage:{getItem:()=>null,setItem:()=>{throw new Error("quota");}}}).reason,"LOCAL_STORAGE_UNAVAILABLE");
assert.equal(createDirectionalForecast({candles:[...history,...future],now:slot+301_000,storage}).created,true);

// TP is resolved as soon as its first closed candle and grace period are available,
// not delayed until the forecast's full five-minute horizon expires.
const earlyStore=new Map();
const earlyStorage={getItem:k=>earlyStore.get(k)??null,setItem:(k,v)=>earlyStore.set(k,v)};
createDirectionalForecast({candles:history,now:slot+1000,storage:earlyStorage});
const early=resolveDirectionalForecasts({candles:[...history,future[0]],now:slot+90_000,storage:earlyStorage});
assert.equal(early.changed,true);
assert.equal(early.rows[0].status,"RESOLVED");
assert.equal(early.rows[0].outcomeReason,"TP");
assert.equal(early.rows[0].resolvedAt,slot+60_000);

// A stop hit also releases the slot on the first completed 1m candle.
const slStore=new Map();
const slStorage={getItem:k=>slStore.get(k)??null,setItem:(k,v)=>slStore.set(k,v)};
createDirectionalForecast({candles:history,now:slot+1000,storage:slStorage});
const slCandle={time:slot,open:2023.7,high:2023.8,low:2022.5,close:2023.0,volume:180};
const slResult=resolveDirectionalForecasts({candles:[...history,slCandle],now:slot+90_000,storage:slStorage});
assert.equal(slResult.rows[0].outcomeReason,"SL");
assert.equal(slResult.rows[0].resolvedAt,slot+60_000);

// If both barriers lie inside one OHLC candle, retain the conservative SL-first rule.
const ambiguousStore=new Map();
const ambiguousStorage={getItem:k=>ambiguousStore.get(k)??null,setItem:(k,v)=>ambiguousStore.set(k,v)};
createDirectionalForecast({candles:history,now:slot+1000,storage:ambiguousStorage});
const ambiguousCandle={time:slot,open:2023.7,high:2025.0,low:2022.5,close:2023.8,volume:180};
const ambiguous=resolveDirectionalForecasts({candles:[...history,ambiguousCandle],now:slot+90_000,storage:ambiguousStorage});
assert.equal(ambiguous.rows[0].outcomeReason,"SL");

// Do not resolve before the first post-entry candle is closed and grace has elapsed.
const graceStore=new Map();
const graceStorage={getItem:k=>graceStore.get(k)??null,setItem:(k,v)=>graceStore.set(k,v)};
createDirectionalForecast({candles:history,now:slot+1000,storage:graceStorage});
const beforeGrace=resolveDirectionalForecasts({candles:[...history,future[0]],now:slot+80_000,storage:graceStorage});
assert.equal(beforeGrace.rows[0].status,"PENDING");

const gapStore=new Map();
const gapStorage={getItem:k=>gapStore.get(k)??null,setItem:(k,v)=>gapStore.set(k,v)};
createDirectionalForecast({candles:history,now:slot+1000,storage:gapStorage});
const noHitBars=Array.from({length:4},(_,i)=>{const open=2023.65,close=2023.7;return {time:slot+i*60_000,open,high:2023.8,low:2023.6,close,volume:180};});
resolveDirectionalForecasts({candles:[...history,...noHitBars],now:slot+330_000,storage:gapStorage});
const gapRows=JSON.parse(gapStore.get("gold-scalper.forecasts.v1"));
assert.equal(gapRows[0].status,"UNRESOLVED");
assert.equal(gapRows[0].outcomeReason,"DATA_GAP");
assert.equal(summarizeForecasts(gapRows).unresolvedDataGaps,1);


// Corrupt or unsupported history must fail closed instead of being silently
// treated as an empty journal and overwritten by the next forecast.
for (const raw of ["{", JSON.stringify({not:"an array"}), JSON.stringify([{id:"bad-row"}])]) {
  const protectedStore = new Map([["gold-scalper.forecasts.v1", raw]]);
  let writes = 0;
  const protectedStorage = {
    getItem:key=>protectedStore.get(key)??null,
    setItem:(key,value)=>{writes++;protectedStore.set(key,value);}
  };
  const failedCreate=createDirectionalForecast({candles:history,now:slot+1000,storage:protectedStorage});
  assert.equal(failedCreate.ok,false);
  assert.equal(failedCreate.reason,"INVALID_FORECAST_HISTORY");
  assert.equal(writes,0,"invalid forecast history must never be overwritten");
  assert.equal(protectedStore.get("gold-scalper.forecasts.v1"),raw);
  const failedResolve=resolveDirectionalForecasts({candles:history,now:slot+1000,storage:protectedStorage});
  assert.equal(failedResolve.ok,false);
  assert.equal(failedResolve.reason,"INVALID_FORECAST_HISTORY");
  assert.equal(writes,0);
}
// A valid-looking record with inverted barriers or duplicate slot is also
// rejected without discarding the user's existing local journal.
const validRow={...result.forecast};
const invalidBarrier={...validRow,id:"bad-barrier",slot:validRow.slot+300000,createdAt:validRow.createdAt+300000,expiresAt:validRow.expiresAt+300000,takeProfit:validRow.stopLoss,stopLoss:validRow.takeProfit};
const invalidStore=new Map([["gold-scalper.forecasts.v1",JSON.stringify([validRow,invalidBarrier])]]);
const invalidStorage={getItem:key=>invalidStore.get(key)??null,setItem:(key,value)=>invalidStore.set(key,value)};
assert.equal(createDirectionalForecast({candles:history,now:slot+1000,storage:invalidStorage}).reason,"INVALID_FORECAST_HISTORY");
assert.equal(JSON.parse(invalidStore.get("gold-scalper.forecasts.v1")).length,2);
const duplicateSlot={...validRow,id:"duplicate-slot"};
const duplicateStore=new Map([["gold-scalper.forecasts.v1",JSON.stringify([validRow,duplicateSlot])]]);
assert.equal(resolveDirectionalForecasts({candles:history,now:slot+1000,storage:{getItem:key=>duplicateStore.get(key),setItem(){throw new Error("must not write");}}}).reason,"INVALID_FORECAST_HISTORY");

const statsSample = [
  {side:"LONG",status:"RESOLVED",outcome:1,outcomeReason:"TP"},
  {side:"LONG",status:"RESOLVED",outcome:-1,outcomeReason:"SL"},
  {side:"SHORT",status:"RESOLVED",outcome:1,outcomeReason:"TP"},
  {side:"SHORT",status:"RESOLVED",outcome:-1,outcomeReason:"HORIZON_CLOSE"},
  {side:"SHORT",status:"RESOLVED",outcome:0,outcomeReason:"HORIZON_CLOSE"},
  {side:"LONG",status:"PENDING",outcome:null,outcomeReason:null},
  {side:"SHORT",status:"UNRESOLVED",outcome:null,outcomeReason:"DATA_GAP"},
  {side:"NEUTRAL",status:"RESOLVED",outcome:0,outcomeReason:"HORIZON_CLOSE"},
];
const stats = summarizeForecasts(statsSample);
assert.equal(stats.total,8);
assert.equal(stats.closedTotal,6);
assert.equal(stats.correct,2);
assert.equal(stats.incorrect,2);
assert.equal(stats.flat,1);
assert.equal(stats.accuracySampleSize,4);
assert.equal(stats.hitRatePct,50);
assert.equal(stats.long.hitRatePct,50);
assert.equal(stats.short.hitRatePct,50);
assert.equal(stats.long.total,2);
assert.equal(stats.short.total,3);
assert.equal(stats.tpHits,2);
assert.equal(stats.slHits,1);
assert.equal(stats.horizonCloses,2);
assert.equal(stats.neutral,1);
assert.equal(stats.pending,1);
assert.equal(stats.unresolvedDataGaps,1);
assert.equal(summarizeForecasts([{side:"LONG",status:"RESOLVED",outcome:0,outcomeReason:"HORIZON_CLOSE"}]).hitRatePct,null,"flat-only outcomes must not create a false 0% hit rate");

console.log("GOLD forecast stream tests passed: UTC 5m slots, closed-candle-only model, early TP/SL close time, grace period, idempotency, data gaps, local persistence and fail-closed history integrity.");
