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
let insertedForecastArgs=null;
const db={
  prepare(sql){
    sqlSeen.push(sql);
    const statement=(args=[])=>({
      bind(...values){return statement(values);},
      async first(){
        if(sql.includes("FROM gold_quotes"))return {...quote,source_quote_capture_id:"run-q:quotes"};
        if(sql.includes("FROM contract_specs"))return {...specs,source_contract_capture_id:"run-c:contractSpecs"};
        if(sql.includes("FROM gold_candle_capture_rows") && sql.includes("interval = '1m'"))return {capture_id:"run-m1:candlesM1"};
        if(sql.includes("FROM gold_candle_capture_rows") && sql.includes("interval = '5m'"))return {capture_id:"run-m5:candlesM5"};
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
        if(sql.includes("INSERT OR IGNORE INTO gold_forecasts")){saved.add(args[0]);insertedForecastArgs=args;}
        return {meta:{changes:0}};
      }
    });
    return statement();
  }
}
const result=await runForecastOnlyCycle(db,now,"evaluation-run-1");
assert.equal(result.forecastAction,"SIGNAL");
assert.equal(result.forecastId,"gold-"+slot);
assert.equal(result.alertQueued,0,"no Telegram recipients means no queued message");
assert.ok(saved.has("gold-"+slot),"forecast must be stored server-side");
assert.ok(insertedForecastArgs, "forecast insert must be captured");
assert.ok(Number.isSafeInteger(insertedForecastArgs[16]) && insertedForecastArgs[16] > 0,
  "forecast insert must persist wall-clock evaluated_at");
assert.equal(insertedForecastArgs[17],"evaluation-run-1",
  "forecast insert must persist the scheduler collection run ID");
assert.equal(insertedForecastArgs[18],"run-m1:candlesM1");
assert.equal(insertedForecastArgs[19],"run-m5:candlesM5");
assert.equal(insertedForecastArgs[20],"run-q:quotes");
assert.equal(insertedForecastArgs[21],"run-c:contractSpecs");
const lineageLookups=sqlSeen.filter(sql=>sql.includes("gold_capture_provenance cp"));
assert.equal(lineageLookups.length,4,"M1, M5, quote and contract lineage must all join capture manifests");
assert.ok(lineageLookups.every(sql=>sql.includes("ORDER BY cp.captured_at DESC")),
  "when a source row has multiple captures, choose the latest capture by receipt time, not random UUID order");
assert.ok(!sqlSeen.some(sql=>/paper_accounts|paper_trades|paper_forecasts/.test(sql)),
  "forecast-only cycle must not read or write virtual ledger tables");
const duplicate=await runForecastOnlyCycle(db,now);
assert.equal(duplicate.forecastAction,"ALREADY_RECORDED","same five-minute slot must not be emitted twice");
console.log("GOLD forecast-only cycle tests passed.");
