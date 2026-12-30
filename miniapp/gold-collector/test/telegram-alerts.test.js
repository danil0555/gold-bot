import test from "node:test";
import assert from "node:assert/strict";
import { verifyTelegramInitData, deliverTelegramOutbox, enqueueForecastAlert } from "../src/telegram-alerts.js";

async function signedInitData(botToken, fields) {
  const enc = new TextEncoder();
  const hmac = async (keyBytes, message) => {
    const key = await crypto.subtle.importKey("raw", keyBytes, {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  };
  const hex = bytes => [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
  const secret = await hmac(enc.encode("WebAppData"), botToken);
  const check = Object.entries(fields).sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0).map(([k,v])=>k+"="+v).join("\n");
  const hash = hex(await hmac(secret, check));
  const params = new URLSearchParams({...fields,hash});
  return params.toString();
}
test("accepts Telegram's published Bot API validation example", async () => {
  const token="5768337691:AAH5YkoiEuPk8-FZa32hStHTqXiLPtAEhx8";
  const initData="query_id=AAHdF6IQAAAAAN0XohDhrOrc&user=%7B%22id%22%3A279058397%2C%22first_name%22%3A%22Vladislav%22%2C%22last_name%22%3A%22Kibenko%22%2C%22username%22%3A%22vdkfrost%22%2C%22language_code%22%3A%22ru%22%2C%22is_premium%22%3Atrue%7D&auth_date=1662771648&hash=c501b71e775f74ce10e377dea85a7ea24ecd640b223ea86dfe453e0eaed2e2b2";
  const now=1662771648*1000;
  const result=await verifyTelegramInitData(initData,token,now);
  assert.deepEqual(result,{userId:"279058397",username:"vdkfrost"});
});
test("accepts a fresh correctly signed Telegram initData and returns server-derived user id", async () => {
  const now=1_800_000_000_000, token="123456:unit-test-token";
  const fields={auth_date:String(Math.floor(now/1000)),query_id:"AAE-test",user:JSON.stringify({id:123456,username:"test"})};
  const result=await verifyTelegramInitData(await signedInitData(token,fields),token,now);
  assert.deepEqual(result,{userId:"123456",username:"test"});
});
test("rejects a bad signature", async () => {
  const now=1_800_000_000_000, token="123456:unit-test-token";
  const fields={auth_date:String(Math.floor(now/1000)),user:JSON.stringify({id:123456})};
  const data=await signedInitData(token,fields);
  assert.equal(await verifyTelegramInitData(data.replace(/hash=[^&]+/,"hash="+"0".repeat(64)),token,now),null);
});
test("rejects expired, future and duplicate-key initData", async () => {
  const now=1_800_000_000_000, token="123456:unit-test-token";
  const expired={auth_date:String(Math.floor(now/1000)-601),user:JSON.stringify({id:123456})};
  const future={auth_date:String(Math.floor(now/1000)+61),user:JSON.stringify({id:123456})};
  assert.equal(await verifyTelegramInitData(await signedInitData(token,expired),token,now),null);
  assert.equal(await verifyTelegramInitData(await signedInitData(token,future),token,now),null);
  const good=await signedInitData(token,{auth_date:String(Math.floor(now/1000)),user:JSON.stringify({id:123456})});
  assert.equal(await verifyTelegramInitData(good+"&auth_date="+Math.floor(now/1000),token,now),null);
});


function fakeOutboxDb(rows, claimChanges = 1) {
  const updates=[];
  const selects=[];
  return {
    updates, selects,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async all() { selects.push({sql,args}); return {results:rows}; },
            async run() { updates.push({sql,args}); return {meta:{changes:sql.includes("SET status = 'SENDING'")?claimChanges:1}}; }
          };
        }
      };
    }
  };
}
test("marks a delivered Telegram outbox item as SENT", async () => {
  const now=1_800_000_000_000;
  const db=fakeOutboxDb([{outbox_id:"out-1",forecast_id:"gold-1800000000000",telegram_user_id:"123",chat_id:"123",message_text:"GOLD LONG",attempts:0,forecast_created_at:1_799_999_000_000,forecast_expires_at:1_800_000_030_000,forecast_side:"LONG",forecast_status:"SIGNAL",entry_min:99,entry_max:101,take_profit:104,stop_loss:97}]);
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async(token,chat,message)=>{
    assert.equal(token,"test-token");assert.equal(chat,"123");
    assert.match(message,/GOLD LONG/);assert.match(message,/Bid 100.00/);assert.match(message,/Ask 100.01/);
  },async forecast => ({
    ok: true, bid: 100, ask: 100.01, spread: 0.01,
    quoteAgeMs: 100, validatedAt: Date.now(), expiresAt: forecast.expires_at
  }));
  assert.deepEqual(result,{attempted:1,sent:1,deferred:false});
  assert.match(db.updates[0].sql,/forecast_expired/);
  assert.match(db.updates[1].sql,/SET status = 'SENDING'/);
  assert.equal(db.updates[1].args[0],1);
  assert.equal(db.updates[1].args[1],now+60_000);
  assert.match(db.updates[1].sql,/f.expires_at > \?/);
  assert.equal(db.updates[1].args[4],now);
  assert.match(db.updates[2].sql,/SET status = 'SENT'/);
  assert.equal(db.updates[2].args[0],now);
  assert.match(db.selects[0].sql,/JOIN gold_forecasts f/);
  assert.match(db.selects[0].sql,/f.expires_at > \?/);
});
test("retries Telegram rate limits using retry_after", async () => {
  const now=1_800_000_000_000;
  const db=fakeOutboxDb([{outbox_id:"out-2",forecast_id:"gold-1800000000001",telegram_user_id:"123",chat_id:"123",message_text:"GOLD SHORT",attempts:0,forecast_created_at:1_799_999_000_000,forecast_expires_at:1_800_000_030_000,forecast_side:"SHORT",forecast_status:"SIGNAL",entry_min:99,entry_max:101,take_profit:96,stop_loss:103}]);
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async()=>{const error=new Error("rate_limited");error.retryAfter=3;throw error;},async forecast => ({
    ok: true, bid: 100, ask: 100.01, spread: 0.01,
    quoteAgeMs: 100, validatedAt: Date.now(), expiresAt: forecast.expires_at
  }));
  assert.deepEqual(result,{attempted:1,sent:0,deferred:false});
  assert.match(db.updates[1].sql,/SET status = 'SENDING'/);
  assert.equal(db.updates[2].args[0],"RETRY");
  assert.equal(db.updates[2].args[1],now+3000);
});
test("marks permanent chat failures DEAD and disables only that subscription", async () => {
  const now=1_800_000_000_000;
  const db=fakeOutboxDb([{outbox_id:"out-3",forecast_id:"gold-1800000000002",telegram_user_id:"123",chat_id:"123",message_text:"GOLD LONG",attempts:0,forecast_created_at:1_799_999_000_000,forecast_expires_at:1_800_000_030_000,forecast_side:"LONG",forecast_status:"SIGNAL",entry_min:99,entry_max:101,take_profit:104,stop_loss:97}]);
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async()=>{
    const error=new Error("telegram_send_failed");error.permanent=true;error.disableSubscription=true;throw error;
  },async forecast => ({
    ok: true, bid: 100, ask: 100.01, spread: 0.01,
    quoteAgeMs: 100, validatedAt: Date.now(), expiresAt: forecast.expires_at
  }));
  assert.deepEqual(result,{attempted:1,sent:0,deferred:false});
  assert.match(db.updates[1].sql,/SET status = 'SENDING'/);
  assert.equal(db.updates[2].args[0],"DEAD");
  assert.match(db.updates[3].sql,/UPDATE gold_telegram_subscriptions SET enabled = 0/);
});
test("does not send an outbox item claimed by another Worker invocation", async () => {
  const now=1_800_000_000_000;
  const db=fakeOutboxDb([{outbox_id:"out-4",forecast_id:"gold-1800000000003",telegram_user_id:"123",chat_id:"123",message_text:"GOLD LONG",attempts:0,forecast_created_at:1_799_999_000_000,forecast_expires_at:1_800_000_030_000,forecast_side:"LONG",forecast_status:"SIGNAL",entry_min:99,entry_max:101,take_profit:104,stop_loss:97}],0);
  let sends=0;
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async()=>{sends++;},async forecast => ({
    ok: true, bid: 100, ask: 100.01, spread: 0.01,
    quoteAgeMs: 100, validatedAt: Date.now(), expiresAt: forecast.expires_at
  }));
  assert.deepEqual(result,{attempted:1,sent:0,deferred:false});
  assert.equal(sends,0);
  assert.match(db.updates[1].sql,/f.expires_at > \?/);
});


test("queues Telegram alerts only for actionable SIGNAL forecasts", async () => {
  const calls=[];
  const db={prepare(sql){return {bind(...args){return {async run(){calls.push({sql,args});return {meta:{changes:1}};}};}};}};
  const base={id:"gold-1800000000000",side:"LONG",entryMin:4000,entryMax:4001,
    takeProfit:4010,stopLoss:3990,expiresAt:1800000300000,modelVersion:"test",
    payload:{referencePrice:4000}};
  const observation=await enqueueForecastAlert(db,{...base,status:"OBSERVATION",statusReason:"STALE_BID_ASK"},1800000000000);
  assert.equal(observation,0,"observations must not create push notifications");
  assert.equal(calls.length,0,"observation must not touch the outbox");
  const signal=await enqueueForecastAlert(db,{...base,status:"SIGNAL"},1800000000000);
  assert.equal(signal,1,"qualified signals should enqueue one notification per enabled subscriber");
  assert.equal(calls.length,1);
  assert.match(calls[0].sql,/FROM gold_telegram_subscriptions WHERE enabled = 1/);
  assert.match(calls[0].args[2],/ПРЕДВАРИТЕЛЬНЫЙ СИГНАЛ/);
  assert.match(calls[0].args[2],/НЕ ВХОДИТЬ БЕЗ ПОВТОРНОЙ ПРОВЕРКИ/);
  assert.match(calls[0].args[2],/Bid\/Ask перепроверяются непосредственно перед отправкой/);
  const expired=await enqueueForecastAlert(db,{...base,status:"SIGNAL",expiresAt:1800000000000},1800000000000);
  assert.equal(expired,0,"expired forecasts must never enter the Telegram outbox");
  assert.equal(calls.length,1,"expired forecast must not create another outbox row");
});

test("terminally expires queued alerts before selection and never claims an expired forecast", async () => {
  const now=1_800_000_000_000;
  const db=fakeOutboxDb([]);
  let sends=0;
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async()=>{sends++;});
  assert.deepEqual(result,{attempted:0,sent:0,deferred:false});
  assert.match(db.updates[0].sql,/SET status = 'DEAD'/);
  assert.match(db.updates[0].sql,/f.expires_at <= \?/);
  assert.equal(db.updates[0].args[0],now);
  assert.match(db.selects[0].sql,/f.expires_at > \?/);
  assert.equal(sends,0);
});


test("suppresses a Telegram alert when final quote validation rejects entry", async () => {
  const now=1_800_000_000_000;
  const row={outbox_id:"out-no-entry",forecast_id:"gold-no-entry",telegram_user_id:"123",chat_id:"123",
    message_text:"GOLD LONG",attempts:0,forecast_created_at:1_799_999_000_000,
    forecast_expires_at:1_800_000_030_000,forecast_side:"LONG",forecast_status:"SIGNAL",
    entry_min:99,entry_max:101,take_profit:104,stop_loss:97};
  const db=fakeOutboxDb([row]);
  let sends=0;
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async()=>{sends++;},
    async()=>({ok:false,reason:"QUOTE_EVENT_STALE",retryable:false}));
  assert.deepEqual(result,{attempted:1,sent:0,deferred:false});
  assert.equal(sends,0);
  assert.equal(db.updates[2].args[0],"DEAD");
  assert.match(db.updates[2].args[2],/entry_validation_QUOTE_EVENT_STALE/);
});

test("retries Telegram delivery when the final quote source is temporarily unavailable", async () => {
  const now=1_800_000_000_000;
  const row={outbox_id:"out-retry-check",forecast_id:"gold-retry-check",telegram_user_id:"123",chat_id:"123",
    message_text:"GOLD LONG",attempts:0,forecast_created_at:1_799_999_000_000,
    forecast_expires_at:1_800_000_030_000,forecast_side:"LONG",forecast_status:"SIGNAL",
    entry_min:99,entry_max:101,take_profit:104,stop_loss:97};
  const db=fakeOutboxDb([row]);
  let sends=0;
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async()=>{sends++;},
    async()=>({ok:false,reason:"BINGX_VALIDATION_UNAVAILABLE",retryable:true}));
  assert.deepEqual(result,{attempted:1,sent:0,deferred:false});
  assert.equal(sends,0);
  assert.equal(db.updates[2].args[0],"RETRY");
  assert.match(db.updates[2].args[2],/entry_validation_BINGX_VALIDATION_UNAVAILABLE/);
});

test("fails closed when the Telegram delivery validator is not wired", async () => {
  const now=1_800_000_000_000;
  const row={outbox_id:"out-no-validator",forecast_id:"gold-no-validator",telegram_user_id:"123",chat_id:"123",
    message_text:"GOLD LONG",attempts:0,forecast_created_at:1_799_999_000_000,
    forecast_expires_at:1_800_000_030_000,forecast_side:"LONG",forecast_status:"SIGNAL",
    entry_min:99,entry_max:101,take_profit:104,stop_loss:97};
  const db=fakeOutboxDb([row]);
  let sends=0;
  const result=await deliverTelegramOutbox(db,"test-token",now,20,async()=>{sends++;});
  assert.deepEqual(result,{attempted:1,sent:0,deferred:false});
  assert.equal(sends,0);
  assert.match(db.updates[2].sql,/SET status = 'DEAD'/);
  assert.match(db.updates[2].sql,/entry_validation_unavailable/);
  assert.equal(db.updates[2].args[0],"out-no-validator");
});
