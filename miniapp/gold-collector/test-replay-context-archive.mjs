import assert from "node:assert/strict";
import { replayAssetCandles, summarizeReplay } from "./research/replay-context-archive.mjs";
const M=60_000,base=1_800_000_000_000;
const flat=Array.from({length:80},(_,i)=>({
  open_time:base+i*M,open:100,high:100.02,low:99.98,close:100,volume:10
}));
const result=replayAssetCandles({asset:"TEST-USDT",candles:flat});
assert.equal(result.sourceBars,80);
assert.equal(result.segmentCount,1);
assert.equal(result.detectorEventCount,0);
assert.deepEqual(summarizeReplay(result).groups,[]);
const withGap=[...flat.slice(0,40),...flat.slice(40).map(c=>({...c,open_time:c.open_time+M}))];
const split=replayAssetCandles({asset:"TEST-USDT",candles:withGap});
assert.equal(split.segmentCount,2);
assert.equal(split.detectorEventCount,0);
assert.equal(split.events.length,0);

const impulse=Array.from({length:90},(_,i)=>({
  open_time:base+i*M,open:100,high:100.02,low:99.98,close:100,volume:10
}));
impulse[60]={...impulse[60],high:100.8,close:100.7};
for(let i=61;i<=65;i++) impulse[i]={...impulse[i],open:100.7,high:100.9,low:100.65,close:100.85};
const replayed=replayAssetCandles({asset:"TEST-USDT",candles:impulse});
const impulseEvents=replayed.events.filter(e=>e.detectedAt===base+61*M);
assert.ok(impulseEvents.some(e=>e.family==="IMPULSE_EXPANSION"&&e.side==="LONG"));
assert.ok(impulseEvents.some(e=>e.family==="RANGE_BREAKOUT"&&e.side==="LONG"));
for(const event of impulseEvents){
  assert.equal(event.context.decisionAt,event.detectedAt);
  assert.equal(event.context.sourceCandleOpenTime,event.detectedAt-M);
  assert.equal(event.multiHorizonContext.decisionAt,event.detectedAt);
  assert.equal(event.multiHorizonContext.horizons.M1.status,"AVAILABLE");
  assert.equal(event.multiHorizonContext.horizons.M5.status,"INSUFFICIENT_HISTORY");
  assert.equal(event.label.mfe10,true);
  assert.equal(event.label.firstTouch,"FAVORABLE_FIRST");
  assert.equal(event.label.firstTouchSymmetric5,"FAVORABLE_FIRST");
  assert.equal(event.label.firstTouchSymmetric10,"FAVORABLE_FIRST");
}

const replaySummary=summarizeReplay(replayed);
assert.ok(replaySummary.multiHorizonGroups.some(g=>g.horizon==="M1"&&g.status==="AVAILABLE"));
assert.ok(replaySummary.multiHorizonGroups.some(g=>g.horizon==="H1"&&g.status==="INSUFFICIENT_HISTORY"));
assert.ok(replaySummary.multiHorizonAlignmentGroups.some(g=>g.horizon==="M1"&&g.alignment==="ALIGNED"));
assert.ok(replaySummary.multiHorizonAlignmentGroups.some(g=>g.horizon==="H1"&&g.alignment==="UNAVAILABLE"));

const ambiguous=impulse.map(c=>({...c}));
ambiguous[61]={...ambiguous[61],low:100.5};
const ambiguousReplay=replayAssetCandles({asset:"TEST-USDT",candles:ambiguous});
const ambiguousEvents=ambiguousReplay.events.filter(e=>e.detectedAt===base+61*M);
assert.ok(ambiguousEvents.length>0);
for(const event of ambiguousEvents) {
  assert.equal(event.label.firstTouch,"AMBIGUOUS_SAME_CANDLE");
  assert.equal(event.label.firstTouchSymmetric5,"AMBIGUOUS_SAME_CANDLE");
  assert.equal(event.label.firstTouchSymmetric10,"AMBIGUOUS_SAME_CANDLE");
}

const adverseFirst=impulse.map(c=>({...c}));
adverseFirst[61]={...adverseFirst[61],high:100.72,low:100.5,close:100.6};
const adverseReplay=replayAssetCandles({asset:"TEST-USDT",candles:adverseFirst});
const adverseEvents=adverseReplay.events.filter(e=>e.detectedAt===base+61*M);
assert.ok(adverseEvents.length>0);
for(const event of adverseEvents) {
  assert.equal(event.label.firstTouch,"ADVERSE_FIRST");
  assert.equal(event.label.firstTouchSymmetric5,"ADVERSE_FIRST");
  assert.equal(event.label.firstTouchSymmetric10,"ADVERSE_FIRST");
}

console.log("Archive replay tests passed: flat baseline, gap segmentation, multi-family events, exact context time and forward labels.");
