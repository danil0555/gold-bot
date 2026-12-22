import assert from "node:assert/strict";
import {selectForecastHorizon,evaluatePaperTradeCandle} from "./scenario-engine.js";

assert.equal(selectForecastHorizon({
  distanceToTarget:8,expectedMovePerMinute:2,structureValidForMinutes:15,dataAgeSeconds:2
}).horizonMinutes,5);
assert.equal(selectForecastHorizon({
  distanceToTarget:17,expectedMovePerMinute:2,structureValidForMinutes:12,dataAgeSeconds:2
}).horizonMinutes,10);
assert.equal(selectForecastHorizon({
  distanceToTarget:40,expectedMovePerMinute:2,structureValidForMinutes:10,dataAgeSeconds:2
}).ready,false);
assert.equal(selectForecastHorizon({
  distanceToTarget:10,expectedMovePerMinute:2,structureValidForMinutes:15,dataAgeSeconds:31
}).reason,"STALE_MARKET_DATA");

const long={side:"LONG",createdAt:1000,expiresAt:1600,entryPrice:2000,takeProfit:2020,stopLoss:1990};
const short={...long,side:"SHORT",takeProfit:1980,stopLoss:2010};
const candle=(time,open,high,low,close)=>({time,open,high,low,close});
assert.deepEqual(evaluatePaperTradeCandle(long,candle(1100,2000,2025,1985,2010)),{
  action:"CLOSE",reason:"SL",exitPrice:1990,conservativeAmbiguousBar:true
});
assert.equal(evaluatePaperTradeCandle(long,candle(1100,2000,2025,1995,2022)).reason,"TP");
assert.equal(evaluatePaperTradeCandle(short,candle(1100,2000,2015,1975,1990)).reason,"SL");
assert.equal(evaluatePaperTradeCandle(long,candle(1700,2000,2010,1995,2005)).reason,"TIME_EXIT");
assert.equal(evaluatePaperTradeCandle(long,candle(900,2000,2010,1995,2005)).action,"IGNORE");
assert.equal(evaluatePaperTradeCandle({...long,filledAt:1200},candle(1100,2000,2025,1985,2010)).reason,"CANDLE_BEFORE_ENTRY");
console.log("GOLD scenario engine tests passed.");
