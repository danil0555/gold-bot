import { gunzipSync } from "node:zlib";

const SYMBOL = "NCCOGOLD2USD-USDT";
const CHANNEL = `${SYMBOL}@bookTicker`;
const DURATION_MS = Number(process.env.PROBE_DURATION_MS ?? 45_000);
const WS_URL = "wss://open-api-swap.bingx.com/swap-market";

if (!Number.isFinite(DURATION_MS) || DURATION_MS < 10_000 || DURATION_MS > 120_000) {
  throw new Error("PROBE_DURATION_MS must be between 10000 and 120000");
}

function decodeFrame(data) {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return gunzipSync(Buffer.from(data)).toString("utf8");
  if (ArrayBuffer.isView(data)) return gunzipSync(Buffer.from(data.buffer, data.byteOffset, data.byteLength)).toString("utf8");
  throw new Error("Unsupported WebSocket frame type");
}

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}

const stats = {
  symbol: SYMBOL,
  channel: CHANNEL,
  durationMs: DURATION_MS,
  connected: false,
  subscribed: false,
  acknowledgements: [],
  errors: [],
  pings: 0,
  pongSent: 0,
  messages: 0,
  validQuotes: 0,
  malformedQuotes: 0,
  bidAskChanges: 0,
  distinctBidAsk: 0,
  lastBid: null,
  lastAsk: null,
  serverTimestampFields: [],
  receiveIntervalsMs: [],
  receiveMinusServerMs: [],
  firstQuote: null,
  lastQuote: null,
  close: null
};

const receiveTimes = [];
const serverDeltas = [];
const uniqueTop = new Set();
let lastReceive = null;
let settled = false;
let timer;

const ws = new WebSocket(WS_URL);
ws.binaryType = "arraybuffer";

const finish = (code, reason) => {
  if (settled) return;
  settled = true;
  clearTimeout(timer);
  stats.close = reason;
  const output = {
    ...stats,
    p50ReceiveIntervalMs: percentile(stats.receiveIntervalsMs, 0.50),
    p95ReceiveIntervalMs: percentile(stats.receiveIntervalsMs, 0.95),
    p99ReceiveIntervalMs: percentile(stats.receiveIntervalsMs, 0.99),
    p50ReceiveMinusServerMs: percentile(stats.receiveMinusServerMs, 0.50),
    p95ReceiveMinusServerMs: percentile(stats.receiveMinusServerMs, 0.95),
    p99ReceiveMinusServerMs: percentile(stats.receiveMinusServerMs, 0.99),
    uniqueTopOfBookStates: uniqueTop.size
  };
  console.log("BINGX_GOLD_WS_PROBE_RESULT=" + JSON.stringify(output));
  try { ws.close(); } catch {}
  process.exitCode = code;
};

ws.addEventListener("open", () => {
  stats.connected = true;
  ws.send(JSON.stringify({
    id: "gold-readonly-probe",
    reqType: "sub",
    dataType: CHANNEL
  }));
});

ws.addEventListener("message", async event => {
  const receivedAt = Date.now();
  let decoded;
  try {
    const raw = event.data instanceof Blob ? await event.data.arrayBuffer() : event.data;
    decoded = decodeFrame(raw).trim();
  } catch (error) {
    stats.errors.push("FRAME_DECODE:" + String(error).slice(0, 160));
    return;
  }

  if (decoded === "Ping") {
    stats.pings += 1;
    ws.send("Pong");
    stats.pongSent += 1;
    return;
  }

  let message;
  try { message = JSON.parse(decoded); }
  catch {
    stats.errors.push("NON_JSON_FRAME:" + decoded.slice(0, 100));
    return;
  }

  stats.messages += 1;
  if (message.id === "gold-readonly-probe" || message.code !== undefined) {
    stats.acknowledgements.push({
      code: message.code ?? null,
      msg: message.msg ?? null,
      dataType: message.dataType ?? null
    });
    if (message.code === 0 && message.dataType === CHANNEL) stats.subscribed = true;
    if (message.code !== undefined && message.code !== 0) {
      stats.errors.push("SUBSCRIPTION_REJECTED:" + String(message.code) + ":" + String(message.msg ?? ""));
    }
  }

  if (message.dataType !== CHANNEL) return;
  const d = message.data ?? message;
  const bid = Number(d.b ?? d.bidPrice);
  const ask = Number(d.a ?? d.askPrice);
  const eventTime = Number(d.T ?? d.E ?? message.ts);
  if (!(Number.isFinite(bid) && bid > 0 && Number.isFinite(ask) && ask >= bid)) {
    stats.malformedQuotes += 1;
    return;
  }

  stats.validQuotes += 1;
  if (lastReceive !== null) stats.receiveIntervalsMs.push(receivedAt - lastReceive);
  lastReceive = receivedAt;
  receiveTimes.push(receivedAt);
  const state = bid + "/" + ask;
  uniqueTop.add(state);
  if (stats.lastBid !== bid || stats.lastAsk !== ask) stats.bidAskChanges += 1;
  stats.lastBid = bid;
  stats.lastAsk = ask;

  if (Number.isFinite(eventTime) && eventTime > 0) {
    stats.serverTimestampFields.push(d.T !== undefined ? "data.T" : d.E !== undefined ? "data.E" : "message.ts");
    serverDeltas.push(receivedAt - eventTime);
    stats.receiveMinusServerMs.push(receivedAt - eventTime);
  }

  const quote = { bid, ask, eventTime: Number.isFinite(eventTime) ? eventTime : null, receivedAt };
  if (!stats.firstQuote) stats.firstQuote = quote;
  stats.lastQuote = quote;
});

ws.addEventListener("error", () => stats.errors.push("WEBSOCKET_ERROR"));
ws.addEventListener("close", event => {
  stats.close = { code: event.code, reason: event.reason };
  if (!settled) finish(stats.subscribed && stats.validQuotes > 0 ? 0 : 0, "SOCKET_CLOSED");
});

timer = setTimeout(() => {
  const enough = stats.connected && stats.subscribed;
  const hasData = stats.validQuotes > 0;
  finish(enough ? 0 : 1, hasData ? "PROBE_WINDOW_COMPLETE" : enough ? "SUBSCRIBED_BUT_NO_QUOTES_IN_WINDOW" : "NO_SUBSCRIPTION_ACK");
}, DURATION_MS);

process.on("SIGTERM", () => finish(1, "SIGTERM"));
