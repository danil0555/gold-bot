import { gunzipSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

const SYMBOL = "NCCOGOLD2USD-USDT";
const URL = "wss://open-api-swap.bingx.com/swap-market";
const DURATION_MS = 90_000;
const CHANNELS = [
  SYMBOL + "@trade",
  SYMBOL + "@kline_1m",
  SYMBOL + "@bookTicker",
  SYMBOL + "@depth20@500ms"
];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const stats = Object.fromEntries(CHANNELS.map(channel => [channel, {
  channel, acknowledgements: 0, ackCodes: [], messages: 0, dataPayloads: 0,
  errors: [], firstReceiveAt: null, lastReceiveAt: null, intervalsMs: [],
  uniqueTopStates: 0, samples: [], rawSamples: []
}]));
const unique = Object.fromEntries(CHANNELS.map(channel => [channel, new Set()]));
let socketError = null, openedAt = null, closed = null;
const ws = new WebSocket(URL);
ws.binaryType = "arraybuffer";

function decode(data) {
  const bytes = Buffer.from(data);
  try { return gunzipSync(bytes).toString("utf8"); }
  catch { return bytes.toString("utf8"); }
}
function record(channel, payload, receivedAt) {
  const s = stats[channel];
  if (!s) return;
  s.messages++;
  if (s.lastReceiveAt !== null) s.intervalsMs.push(receivedAt - s.lastReceiveAt);
  s.firstReceiveAt ??= receivedAt;
  s.lastReceiveAt = receivedAt;
  const d = payload?.data;
  if (payload?.code !== undefined && d == null) {
    s.acknowledgements++;
    s.ackCodes.push(payload.code);
    if (Number(payload.code) !== 0) s.errors.push(String(payload.msg || payload.message || payload.code));
  } else if (payload?.code !== undefined && Number(payload.code) !== 0) {
    s.errors.push(String(payload.msg || payload.message || payload.code));
  }
  if (d == null) return;
  s.dataPayloads++;
  if (s.rawSamples.length < 5) {
    try { s.rawSamples.push(JSON.stringify(payload).slice(0, 4000)); } catch { /* diagnostic sample only */ }
  }
  let signature = null;
  if (channel.endsWith("@trade")) {
    const rows = Array.isArray(d) ? d : [d];
    for (const x of rows.slice(0, 3)) if (s.samples.length < 5) s.samples.push({ tradeId: x.t, tradeTime: x.T, price: x.p, quantity: x.q, maker: x.m });
    signature = rows.map(x => [x.t,x.T,x.p,x.q].join(":")).join("|");
  } else if (channel.endsWith("@kline_1m")) {
    const rows = Array.isArray(d) ? d : [d];
    for (const x of rows.slice(0, 2)) if (s.samples.length < 5) s.samples.push({ candleTime: x.T ?? x.t, open: x.o, high: x.h, low: x.l, close: x.c, volume: x.v });
    signature = rows.map(x => [x.T ?? x.t,x.o,x.h,x.l,x.c,x.v].join(":")).join("|");
  } else if (channel.endsWith("@bookTicker")) {
    const x = Array.isArray(d) ? d[0] : d;
    if (x && s.samples.length < 5) s.samples.push({ bid: x.b, bidQty: x.B, ask: x.a, askQty: x.A, timestamp: x.T });
    signature = x ? [x.b,x.B,x.a,x.A].join(":") : null;
  } else if (channel.includes("@depth")) {
    if (s.samples.length < 5) s.samples.push({ serverMessageTime: payload.ts ?? d.time, bids: d.bids?.slice?.(0,2), asks: d.asks?.slice?.(0,2) });
    signature = JSON.stringify([d.bids?.slice?.(0,5),d.asks?.slice?.(0,5)]);
  }
  if (signature !== null) unique[channel].add(signature);
  s.uniqueTopStates = unique[channel].size;
}
const timeout = setTimeout(() => { try { ws.close(1000, "probe complete"); } catch {} }, DURATION_MS + 5_000);
const done = new Promise((resolve, reject) => {
  ws.onopen = async () => {
    openedAt = Date.now();
    for (const channel of CHANNELS) {
      ws.send(JSON.stringify({ id: randomUUID(), reqType: "sub", dataType: channel }));
      await sleep(350);
    }
    setTimeout(() => { try { ws.close(1000, "probe complete"); } catch {} }, DURATION_MS);
  };
  ws.onmessage = event => {
    const receivedAt = Date.now();
    const text = decode(event.data);
    if (text.trim() === "Ping") { try { ws.send("Pong"); } catch {} return; }
    let payload;
    try { payload = JSON.parse(text); } catch { return; }
    const channel = payload?.dataType;
    if (channel && stats[channel]) record(channel, payload, receivedAt);
    else if (payload?.code !== undefined && Number(payload.code) !== 0) {
      for (const channel of CHANNELS) {
        const s=stats[channel];
        if (s.acknowledgements===0 && s.errors.length===0) s.errors.push("unmatched response: "+String(payload.msg||payload.code));
      }
    }
  };
  ws.onerror = event => { socketError = String(event?.message || "websocket_error"); };
  ws.onclose = event => { closed = { code:event.code, reason:event.reason }; resolve(); };
});
await Promise.race([done, new Promise((_,reject)=>setTimeout(()=>reject(new Error("WebSocket close timeout")),DURATION_MS+15_000))]).finally(()=>clearTimeout(timeout));
const percentile=(a,p)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return Number(s[Math.floor((s.length-1)*p)].toFixed(1));};
for (const s of Object.values(stats)) {
  s.receiveIntervalMs = { p50:percentile(s.intervalsMs,.5), p95:percentile(s.intervalsMs,.95), p99:percentile(s.intervalsMs,.99) };
  delete s.intervalsMs;
}
const summary = {
  generatedAt:new Date().toISOString(), symbol:SYMBOL, endpoint:URL,
  durationMs:openedAt?Date.now()-openedAt:null, socketError, closed,
  channels:stats,
  limitations:[
    "Single short public read-only compatibility probe; not a continuous availability or latency SLA.",
    "Successful subscription acknowledgement does not prove that the channel emits live events.",
    "Receive timestamps are client-side; exchange event timestamps have channel-specific semantics.",
    "No order execution, account access, persistent storage, or production service changes."
  ]
};
await mkdir("artifacts/gold-gold-ws-probe",{recursive:true});
await writeFile("artifacts/gold-gold-ws-probe/summary.json",JSON.stringify(summary,null,2)+"\n");
process.stdout.write(JSON.stringify(summary,null,2)+"\n");
