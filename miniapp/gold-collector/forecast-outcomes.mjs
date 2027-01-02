// Deterministic research-only outcome evaluation for persisted GOLD forecasts.
// Uses fully closed M1 LAST_PRICE OHLC candles; this is not fill simulation.
const TERMINAL = new Set(["TP_HIT","SL_HIT","NOT_TRIGGERED","EXPIRED","AMBIGUOUS","DATA_GAP"]);
const finite = value => Number.isFinite(Number(value));
export function evaluateForecastOutcome(forecast, candles, now = Date.now()) {
  if (!forecast || !["LONG","SHORT"].includes(forecast.side) || !Array.isArray(candles) ||
      !["SIGNAL","OBSERVATION"].includes(forecast.status) ||
      !["created_at","expires_at","entry_min","entry_max","take_profit","stop_loss"].every(k => finite(forecast[k])) ||
      Number(forecast.expires_at) <= Number(forecast.created_at) ||
      Number(forecast.entry_max) < Number(forecast.entry_min)) {
    return { status:"DATA_GAP", reason:"INVALID_FORECAST_OR_CANDLE_INPUT" };
  }
  const createdAt=Number(forecast.created_at), expiresAt=Number(forecast.expires_at);
  const closed=candles.filter(c=>finite(c.open_time)&&Number(c.open_time)>=createdAt&&Number(c.open_time)+60_000<=now&&Number(c.open_time)<expiresAt)
    .map(c=>({open_time:Number(c.open_time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close)}))
    .sort((a,b)=>a.open_time-b.open_time);
  for(const c of closed) {
    if(![c.open,c.high,c.low,c.close].every(Number.isFinite)||c.low<=0||c.high<Math.max(c.open,c.close)||c.low>Math.min(c.open,c.close))
      return {status:"DATA_GAP",reason:"INVALID_CLOSED_M1_CANDLE",candleOpenTime:c.open_time};
  }
  let entered=false, expected=createdAt;
  for(const candle of closed) {
    if(candle.open_time!==expected) return {status:"DATA_GAP",reason:"MISSING_M1_CANDLE",candleOpenTime:expected};
    expected+=60_000;
    const long=forecast.side==="LONG";
    const entryTouched=candle.low<=Number(forecast.entry_max)&&candle.high>=Number(forecast.entry_min);
    const tpTouched=long?candle.high>=Number(forecast.take_profit):candle.low<=Number(forecast.take_profit);
    const slTouched=long?candle.low<=Number(forecast.stop_loss):candle.high>=Number(forecast.stop_loss);
    if(!entered) {
      if(!entryTouched) continue;
      // OHLC cannot prove whether the entry zone was reached before a barrier
      // within the same candle. Never assume an intrabar sequence.
      if(tpTouched||slTouched) return {status:"AMBIGUOUS",reason:"ENTRY_AND_BARRIER_IN_SAME_CANDLE",candleOpenTime:candle.open_time};
      entered=true;
      continue;
    }
    if(tpTouched&&slTouched) return {status:"AMBIGUOUS",reason:"TP_AND_SL_IN_SAME_CANDLE",candleOpenTime:candle.open_time};
    if(tpTouched) return {status:"TP_HIT",reason:"TAKE_PROFIT_TOUCHED",outcomeAt:candle.open_time+60_000,outcomePrice:Number(forecast.take_profit),candleOpenTime:candle.open_time};
    if(slTouched) return {status:"SL_HIT",reason:"STOP_LOSS_TOUCHED",outcomeAt:candle.open_time+60_000,outcomePrice:Number(forecast.stop_loss),candleOpenTime:candle.open_time};
  }
  if(Number(now)<expiresAt) return {status:"PENDING",entered,reason:entered?"ENTRY_REACHED_WAITING_FOR_BARRIER":"WAITING_FOR_ENTRY"};
  const lastExpected=expiresAt-60_000;
  if(expected<=lastExpected) return {status:"DATA_GAP",reason:"INCOMPLETE_M1_HISTORY_TO_EXPIRY",candleOpenTime:expected};
  if(!entered) return {status:"NOT_TRIGGERED",reason:"ENTRY_ZONE_NOT_REACHED",outcomeAt:expiresAt,candleOpenTime:lastExpected};
  const expiryCandle=closed.at(-1);
  if(!expiryCandle||expiryCandle.open_time!==lastExpected) return {status:"DATA_GAP",reason:"MISSING_EXPIRY_CANDLE",candleOpenTime:lastExpected};
  return {status:"EXPIRED",reason:"ENTRY_REACHED_NO_BARRIER_BEFORE_EXPIRY",outcomeAt:expiresAt,outcomePrice:expiryCandle.close,candleOpenTime:lastExpected};
}
export function isTerminalForecastOutcome(status) { return TERMINAL.has(status); }
