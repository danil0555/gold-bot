import assert from "node:assert/strict";
import { runForecastOnlyCycle } from "./src/paper-cycle.js";

const slot = 1_800_000_000_000;
const now = slot + 1_000;
const m1 = Array.from({length:80}, (_,i) => {
  const open = 2000 + i * 0.2;
  const close = open + 0.2;
  return {open_time:slot-80*60_000+i*60_000,open,high:close+0.1,low:open-0.1,close,volume:100+i};
});
const m5 = Array.from({length:60}, (_,i) => ({
  open_time:slot-60*300_000+i*300_000,open:2000,high:2010,low:1990,close:2005,volume:100
}));
const quote={symbol:"NCCOGOLD2USD-USDT",bid:2016.09,ask:2016.1,bid_qty:10,ask_qty:10,observed_at:now-600,collected_at:now-500};
const specs={symbol:"NCCOGOLD2USD-USDT",contract_size:1,quantity_precision:3,price_precision:2,
  maker_fee_rate:0.0002,taker_fee_rate:0.0005,min_quantity:0.001,min_notional_usdt:5,collected_at:slot};
const sqlSeen=[];
const saved=new Set();
let insertedForecast=null;
const db={
  prepare(sql){
    sqlSeen.push(sql);
    const statement=(args=[])=>({
      bind(...values){return statement(values);},
      async first(){
        if(sql.includes("FROM gold_quotes"))return quote;
        if(sql.includes("FROM contract_specs"))return specs;
        if(sql.includes("FROM gold_forecasts"))return saved.has(args[0])?{forecast_id:args[0]}:null;
        return null;
      },
      async all(){
        if(sql.includes("FROM gold_candles")){
          const interval=args[0];
          return {results:[...(interval==="1m"?m1:m5)].reverse()};
        }
        return {results:[]};
      },
      async run(){
        if(sql.includes("INSERT OR IGNORE INTO gold_forecasts")){
          saved.add(args[0]);
          insertedForecast={id:args[0],createdAt:args[1],expiresAt:args[2],
            sourceQuoteObservedAt:args[14],payload:JSON.parse(args[15])};
        }
        return {meta:{changes:0}};
      }
    });
    return statement();
  }
}
const result=await runForecastOnlyCycle(db,now);
assert.equal(result.forecastAction,"SIGNAL");
assert.equal(result.forecastId,"gold-"+slot);
assert.equal(result.alertQueued,0,"no Telegram recipients means no queued message");
assert.ok(saved.has("gold-"+slot),"forecast must be stored server-side");
assert.equal(insertedForecast.createdAt,now,"created_at must be the actual evaluation time, not the earlier candle boundary");
assert.ok(insertedForecast.sourceQuoteObservedAt <= now + 15_000,
  "source quote exchange time must be within the documented exchange-clock tolerance of evaluation");
assert.equal(insertedForecast.payload.decisionBoundaryAt,slot,
  "the closed-candle boundary must remain separately traceable");
assert.equal(insertedForecast.expiresAt,now + insertedForecast.payload.horizonMinutes*60_000,
  "forecast lifetime must start at actual evaluation time");
assert.ok(!sqlSeen.some(sql=>/paper_accounts|paper_trades|paper_forecasts/.test(sql)),
  "forecast-only cycle must not read or write virtual ledger tables");
const duplicate=await runForecastOnlyCycle(db,now);
assert.equal(duplicate.forecastAction,"ALREADY_RECORDED","same five-minute slot must not be emitted twice");
console.log("GOLD forecast-only cycle tests passed.");
