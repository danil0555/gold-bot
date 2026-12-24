import assert from "node:assert/strict";
import { diagnoseSeries } from "./diagnose-last-mark-m1.mjs";
const from=1_800_000_000_000, to=from+6*60_000;
const lastRows=[], markRows=[];
for(let i=0;i<6;i++){
 const t=from+i*60_000;
 lastRows.push({open_time:t,open:100+i,high:102+i,low:99+i,close:101+i,volume:10});
 markRows.push({open_time:t,open:100+i,high:102+i,low:99+i,close:i<4?100:105+i-4,volume:0});
}
lastRows[1].close=lastRows[1].open;
markRows[1].open=markRows[1].close;
markRows[2].high=markRows[2].low=markRows[2].open=markRows[2].close;
const last={schema:"gold-scalper-m1-backfill-candidate-v1",symbol:"NCCOGOLD2USD-USDT",interval:"1m",range:{from,to,toExclusive:true},candles:lastRows};
const mark={schema:"gold-scalper-mark-m1-backfill-candidate-v1",symbol:"NCCOGOLD2USD-USDT",interval:"1m",range:{from,to,toExclusive:true},candles:markRows};
const result=diagnoseSeries(last,mark,{unchangedRunMinutes:2});
assert.equal(result.counts.expected,6);
assert.equal(result.counts.matched,6);
assert.equal(result.counts.lastFlatBody,1);
assert.equal(result.counts.markFlatBody,4);
assert.equal(result.counts.markZeroRange,1);
assert.equal(result.markPriceDiagnostics.allReturnedVolumeValuesZero,true);
assert.equal(result.markPriceDiagnostics.longestConsecutiveUnchangedCloseRunMinutes,4);
assert.equal(result.markPriceDiagnostics.volumeInterpretation,"UNAVAILABLE_NOT_LIQUIDITY");
assert.throws(()=>diagnoseSeries(last,{...mark,range:{from,to:to+60_000}}),/match exactly/);
assert.throws(()=>diagnoseSeries({...last,candles:[...lastRows,lastRows[0]]},mark),/duplicate/);
assert.equal(diagnoseSeries(last,{...mark,candles:markRows.map((r,i)=>i? r:{...r,volume:1})}).markPriceDiagnostics.allReturnedVolumeValuesZero,false);
assert.equal(diagnoseSeries(last,{...mark,candles:markRows.filter((_,i)=>i!==2)}).markPriceDiagnostics.longestConsecutiveUnchangedCloseRunMinutes,1);\nassert.throws(()=>diagnoseSeries(last,mark,{unchangedRunMinutes:1}),/integer >= 2/);
process.stdout.write("Last/Mark diagnostics tests passed\n");
