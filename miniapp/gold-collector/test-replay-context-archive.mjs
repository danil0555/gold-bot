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
console.log("Archive replay tests passed: flat-series no-event baseline and strict gap segmentation.");
