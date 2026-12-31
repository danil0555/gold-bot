import assert from "node:assert/strict";
import { analyzeSymbolCandles, normalizeCandle, splitContinuousSegments, assessHistoryCoverage, candidateExcursions, candidateVolatilityNormalizedOutcomes, DEFAULT_SCREEN_SYMBOLS, resolveScreenConfig } from "./multiasset-opportunity-screen.mjs";

const base = Date.UTC(2026,0,1);
const rows = Array.from({length:80},(_,i)=>({
  open_time:base+i*60_000,open:100,high:100.02,low:99.98,close:100,volume:10
}));
rows[55]={...rows[55],open:100,high:100.25,low:100,close:100.22,volume:30};
assert.equal(normalizeCandle({time:base,open:100,high:101,low:99,close:100,volume:1},base+120_000)?.open_time,base);
assert.equal(normalizeCandle({time:base+1,open:100,high:101,low:99,close:100,volume:1},base+120_000),null);
assert.equal(splitContinuousSegments([...rows.slice(0,30),...rows.slice(31)]).length,2);
assert.deepEqual(DEFAULT_SCREEN_SYMBOLS,[
  "NCCOGOLD2USD-USDT","BTC-USDT","ETH-USDT","SOL-USDT","XRP-USDT","DOGE-USDT","SUI-USDT","AVAX-USDT",
  "ADA-USDT","BCH-USDT","BNB-USDT","DOT-USDT","LINK-USDT","LTC-USDT","TRX-USDT"
]);
assert.equal(DEFAULT_SCREEN_SYMBOLS.length,15);
assert.deepEqual(resolveScreenConfig({MULTIASSET_DAYS:"90",MULTIASSET_SYMBOLS:"SUI-USDT,DOGE-USDT,SOL-USDT,ETH-USDT"}),{
  days:90,symbols:["SUI-USDT","DOGE-USDT","SOL-USDT","ETH-USDT"]
});
assert.throws(()=>resolveScreenConfig({MULTIASSET_DAYS:"181"}),/1 to 180/);
assert.throws(()=>resolveScreenConfig({MULTIASSET_SYMBOLS:"BTC-USDT,BTC-USDT"}),/unique subset/);
assert.throws(()=>resolveScreenConfig({MULTIASSET_SYMBOLS:"FAKE-USDT"}),/unique subset/);
const coverageStart=Date.UTC(2026,0,1), coverageEnd=coverageStart+100*60_000;
const fullRows=Array.from({length:100},(_,i)=>({open_time:coverageStart+i*60_000}));
assert.equal(assessHistoryCoverage(fullRows,coverageStart,coverageEnd,{edgeToleranceMinutes:0}).passes,true);
assert.equal(assessHistoryCoverage(fullRows.slice(30),coverageStart,coverageEnd,{edgeToleranceMinutes:0}).passes,false);
assert.equal(assessHistoryCoverage(fullRows.slice(1),coverageStart,coverageEnd,{edgeToleranceMinutes:0}).startsNearWindow,false);

const excursionBase = Date.UTC(2026, 0, 2);
const excursionCandles = Array.from({length:7},(_,i)=>({
  open_time:excursionBase+i*60_000,open:100,high:100.1,low:99.9,close:100,volume:1
}));
// The trigger candle must be excluded; the fifth post-signal bar must be included.
excursionCandles[0]={...excursionCandles[0],high:110,low:90};
excursionCandles[5]={...excursionCandles[5],high:102,low:99};
excursionCandles[6]={...excursionCandles[6],high:120,low:80};
const excursion = candidateExcursions([excursionCandles],[[
  {detectedAt:excursionBase+60_000,priceClose:100,side:"LONG",family:"RANGE_BREAKOUT"}
]]);
assert.equal(excursion.all.candidates,1);
assert.equal(excursion.all.mfe10Rate,1);
assert.equal(excursion.all.mae5Rate,1);
assert.ok(Math.abs(excursion.all.medianMfeBps-200)<1e-9);


const atrBase=Date.UTC(2026,0,3);
const atrCandles=Array.from({length:30},(_,i)=>({
  open_time:atrBase+i*60_000,open:100,high:100.1,low:99.9,close:100,volume:1
}));
// A large trigger candle must not contaminate the prior-only ATR baseline.
atrCandles[22]={...atrCandles[22],high:110,low:90};
atrCandles[23]={...atrCandles[23],high:100.4,low:99.8,close:100.1};
const atrOut=candidateVolatilityNormalizedOutcomes([atrCandles],[[
  {detectedAt:atrBase+22*60_000,priceClose:100,side:"LONG",family:"RANGE_BREAKOUT"}
]]);
assert.equal(atrOut.all.candidates,1);
assert.ok(Math.abs(atrOut.all.medianMfeAtr-2)<1e-9);
assert.ok(Math.abs(atrOut.all.medianMaeAtr-1)<1e-9);
assert.equal(atrOut.all.favorableAtThresholdRate,1);
assert.equal(atrOut.all.adverseAtThresholdRate,1);
assert.throws(()=>candidateVolatilityNormalizedOutcomes([atrCandles],[[]],{lookback:2}),/invalid/);

const result=analyzeSymbolCandles("TEST-USDT",rows);
assert.equal(result.symbol,"TEST-USDT");
assert.ok(result.observedBars>0);
assert.ok(result.rawEvents>=1);
assert.ok(result.LONG.episodes>=0 && result.SHORT.episodes>=0);
assert.equal(result.excursions.all.candidates,result.excursions.LONG.candidates+result.excursions.SHORT.candidates);
assert.ok(result.uniqueCandidatesPerObservedHour>=0);
assert.ok(result.movementProfile.medianAbs1mReturnBps>=0);
assert.ok(result.movementProfile.median5mRangeBps>=0);
console.log("multi-asset opportunity screen tests passed");
