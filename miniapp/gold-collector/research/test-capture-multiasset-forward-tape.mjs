import assert from "node:assert/strict";
import { DEFAULT_SYMBOLS, CAPTURE_DURATION_MS, resolveCaptureConfig } from "./capture-multiasset-forward-tape.mjs";
import { normalizeMarketMessage } from "./websocket-market-normalizer.mjs";

const config = resolveCaptureConfig({});
assert.deepEqual(config.symbols, DEFAULT_SYMBOLS);
assert.equal(config.durationMs, CAPTURE_DURATION_MS);
assert.equal(config.sessionId, "session-01");
assert.match(config.outputDir, /^artifacts\//);

assert.throws(() => resolveCaptureConfig({FORWARD_CAPTURE_SYMBOLS:"BTC-USDT,ETH-USDT,SOL-USDT"}), /must contain/);
assert.throws(() => resolveCaptureConfig({FORWARD_CAPTURE_SYMBOLS:"SOL-USDT,SUI-USDT,ETH-USDT,SOL-USDT"}), /must contain/);
assert.throws(() => resolveCaptureConfig({FORWARD_CAPTURE_MINUTES:"29"}), /frozen at exactly 30/);
assert.throws(() => resolveCaptureConfig({FORWARD_CAPTURE_SESSION:"session-11"}), /Invalid pre-registered/);
assert.throws(() => resolveCaptureConfig({FORWARD_CAPTURE_OUT:"../tmp"}), /under artifacts/);

const now = 1_800_000_000_000;
const trade = normalizeMarketMessage({
  code:0,dataType:"SOL-USDT@trade",
  data:[{t:"2106395788706476032",T:now,s:"SOL-USDT",p:"120.5",q:"2.25",m:false}]
},now,"SOL-USDT");
assert.equal(trade.type,"market_data");
assert.equal(trade.events[0].tradeId,"2106395788706476032");
assert.equal(trade.events[0].buyerIsMaker,false);

const book = normalizeMarketMessage({
  code:0,dataType:"SUI-USDT@bookTicker",
  data:{s:"SUI-USDT",b:"1.2",B:"100",a:"1.201",A:"90",T:now}
},now,"SUI-USDT");
assert.equal(book.type,"market_data");
assert.equal(book.events[0].bid,1.2);

const depth = normalizeMarketMessage({
  code:0,dataType:"ETH-USDT@depth20@500ms",ts:now,
  data:{bids:[["2000","1"],["1999","2"]],asks:[["2001","1"],["2002","2"]]}
},now,"ETH-USDT");
assert.equal(depth.type,"market_data");
assert.equal(depth.events[0].sourceBookTime,null);
assert.equal(depth.events[0].constructedAt,now);

console.log("multiasset forward capture tests passed");
