import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { replayExistingFlowCaptures } from "./research/replay-existing-multiasset-flow-captures.mjs";
const M=60_000,base=1_800_000_000_000;
const symbols=["SOL-USDT","SUI-USDT","ETH-USDT"];
function makeSession(sessionId,shift){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"flow-capture-"));
  const tape={},perSymbol={};
  for(const symbol of symbols){
    const trades=Array.from({length:12},(_,i)=>({
      tradeId:symbol+"-"+sessionId+"-"+i,eventTime:base+shift+i*30_000,
      price:100+i*.01,quantity:1,buyerIsMaker:i%2===0
    }));
    const bookSnapshots=Array.from({length:3},(_,i)=>({
      eventTime:base+shift+i*60_000,bid:100+i*.01,ask:100.02+i*.01,
      bidQty:10+i,askQty:9+i
    }));
    const flowSamples=Array.from({length:3},(_,i)=>{
      const anchorAt=base+shift+i*60_000;
      const flow={};
      for(const h of ["1m","3m","5m"])flow[h]={aggressorImbalance:(i-1)*.25};
      return {anchorAt,lastPriceAtAnchor:100+i*.01,flow};
    });
    tape[symbol]={trades,bookSnapshots,depthSnapshots:[],finalizedM1Candles:[],flowSamples};
    perSymbol[symbol]={tape:{uniqueTrades:trades.length,duplicateTradeIds:0,outOfOrderTradeArrivals:0,
      bookTickerSnapshots:bookSnapshots.length,sampledDepthSnapshots:0,finalizedM1Candles:3,klineGapIntervals:0}};
  }
  fs.writeFileSync(path.join(dir,"summary.json"),JSON.stringify({sessionId,startedAt:"2026-12-27T00:00:00.000Z",
    endedAt:"2026-12-27T00:30:00.000Z",durationMs:30*60_000,symbols,perSymbol}));
  fs.writeFileSync(path.join(dir,"market-tape.json.gz"),gzipSync(JSON.stringify(tape)));
  return dir;
}
const a=makeSession("test-01",0),b=makeSession("test-02",1_000_000);
try{
  const result=replayExistingFlowCaptures([a,b]);
  assert.equal(result.sessions.length,2);
  for(const symbol of symbols){
    assert.equal(result.assets[symbol].flowEndpointAnalysis.captureCount,2);
    assert.equal(result.assets[symbol].quoteContext.perCapture.length,2);
    assert.equal(result.assets[symbol].captureQuality.length,2);
  }
  assert.ok(result.assets["SOL-USDT"].quoteContext.pooled.sampleCount>0);
  console.log("Existing multiasset flow capture replay tests passed: two sessions, three assets, past-only book joins and endpoint analysis.");
}finally{
  fs.rmSync(a,{recursive:true,force:true});fs.rmSync(b,{recursive:true,force:true});
}
