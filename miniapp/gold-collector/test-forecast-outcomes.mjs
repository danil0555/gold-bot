import assert from "node:assert/strict";
import { evaluateForecastOutcome, isTerminalForecastOutcome } from "./forecast-outcomes.mjs";
const base={forecast_id:"gold-600000",created_at:600000,expires_at:900000,side:"LONG",status:"SIGNAL",entry_min:100,entry_max:101,take_profit:105,stop_loss:97};
const candle=(open_time,open,high,low,close)=>({open_time,open,high,low,close});
let result=evaluateForecastOutcome(base,[
 candle(600000,102,103,101.2,102),
 candle(660000,102,104,100.5,101),
 candle(720000,101,105.2,100.8,104)
],780000);
assert.equal(result.status,"TP_HIT");
assert.equal(result.outcomePrice,105);
result=evaluateForecastOutcome(base,[
 candle(600000,102,103,100.5,101),
 candle(660000,101,102,96.8,98)
],720000);
assert.equal(result.status,"AMBIGUOUS","entry and SL inside same candle cannot be sequenced");
result=evaluateForecastOutcome(base,[
 candle(600000,102,103,101.2,102),
 candle(660000,102,103,101.1,102),
 candle(720000,102,103,101.1,102),
 candle(780000,102,103,101.1,102),
 candle(840000,102,103,101.1,102)
],900000);
assert.equal(result.status,"NOT_TRIGGERED");
const short={...base,side:"SHORT",take_profit:96,stop_loss:104};
result=evaluateForecastOutcome(short,[
 candle(600000,102,103,100.5,101),
 candle(660000,101,103,100.5,102),
 candle(720000,102,103,95.8,97)
],780000);
assert.equal(result.status,"TP_HIT");
result=evaluateForecastOutcome(base,[
 candle(600000,102,103,100.5,101),
 candle(720000,101,102,100.5,101)
],780000);
assert.equal(result.status,"DATA_GAP","missing M1 interval fails closed");
result=evaluateForecastOutcome(base,[
 candle(600000,102,103,101.2,102),
 candle(660000,102,103,101.2,102),
 candle(720000,102,103,101.2,102),
 candle(780000,102,103,101.2,102),
 candle(840000,102,103,101.2,102)
],900000);
assert.equal(result.status,"NOT_TRIGGERED");
assert.ok(isTerminalForecastOutcome("TP_HIT"));
assert.ok(!isTerminalForecastOutcome("PENDING"));
console.log("GOLD forecast outcome tests passed: TP/SL, entry ambiguity, expiry, short direction and missing-data fail-closed.");
