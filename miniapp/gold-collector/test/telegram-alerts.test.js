import test from "node:test";
import assert from "node:assert/strict";
import { verifyTelegramInitData } from "../src/telegram-alerts.js";

async function signedInitData(botToken, fields) {
  const enc = new TextEncoder();
  const hmac = async (keyBytes, message) => {
    const key = await crypto.subtle.importKey("raw", keyBytes, {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  };
  const hex = bytes => [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
  const secret = await hmac(enc.encode(botToken), "WebAppData");
  const check = Object.entries(fields).sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0).map(([k,v])=>k+"="+v).join("\n");
  const hash = hex(await hmac(secret, check));
  const params = new URLSearchParams({...fields,hash});
  return params.toString();
}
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
