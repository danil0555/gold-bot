import { gunzipSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import {
  decodeWebSocketFrame, normalizeMarketMessage, KlineCloseTracker, TradeDeduplicator
} from "./websocket-market-normalizer.mjs";
import { analyzeTradeFlowTape } from "./analyze-trade-flow-tape.mjs";

const SYMBOL = "NCCOGOLD2USD-USDT";
const URL = "wss://open-api-swap.bingx.com/swap-market";
const CAPTURE_HOURS = Number(process.env.GOLD_CAPTURE_HOURS ?? "0.5");
if (!Number.isFinite(CAPTURE_HOURS) || CAPTURE_HOURS < 0.5 || CAPTURE_HOURS > 4.5) {
  throw new Error("GOLD_CAPTURE_HOURS must be between 0.5 and 4.5");
}
const DURATION_MS = CAPTURE_HOURS * 60 * 60_000;
const CHANNELS = [
  SYMBOL + "@trade", SYMBOL + "@kline_1m",
  SYMBOL + "@bookTicker", SYMBOL + "@depth20@500ms"
];
const MAX_TRADES = 250_000, MAX_BOOK = 40_000, MAX_DEPTH = 9_000, MAX_KLINE_REJECTIONS = 100;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const stats = Object.fromEntries(CHANNELS.map(channel => [channel, {
  messages: 0, acknowledgements: 0, dataFrames: 0, invalidFrames: 0,
  invalidReasons: {}, firstReceiveAt: null, lastReceiveAt: null, intervalsMs: []
}]));
const dedupe = new TradeDeduplicator(100_000);
const trades = [], bookSnapshots = [], depthSnapshots = [], closedKlines = [], rejectedKlineDiagnostics = [];
const klineTracker = new KlineCloseTracker(60_000);
let tradeDuplicates = 0, tradeOutOfOrderArrivalCount = 0, previousTradeEventTime = null;
let klineGapIntervals = 0, klineRejectedUpdates = 0;
let lastDepthSampleAt = 0, lastBookUpdateId = null, tradeReceiveIndex = 0;
let pingFrames = 0, pongSent = 0, socketError = null, openedAt = null, closed = null;
let stopReason = "RUNNING";
const ws = new WebSocket(URL);
ws.binaryType = "arraybuffer";

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.floor((sorted.length - 1) * p)].toFixed(1));
}
function noteFrame(channel, receivedAt) {
  const s = stats[channel];
  if (!s) return;
  s.messages++;
  if (s.lastReceiveAt !== null) s.intervalsMs.push(receivedAt - s.lastReceiveAt);
  s.firstReceiveAt ??= receivedAt;
  s.lastReceiveAt = receivedAt;
}
function invalid(channel, reason) {
  const s = stats[channel];
  if (!s) return;
  s.invalidFrames++;
  s.invalidReasons[reason] = (s.invalidReasons[reason] ?? 0) + 1;
}
const closeSocket = reason => {
  stopReason = reason;
  try { ws.close(1000, reason.slice(0, 120)); } catch {}
};
let connectTimeout = null, durationTimer = null, captureTimeout = null;
const done = new Promise((resolve, reject) => {
  connectTimeout = setTimeout(() => {
    try { ws.close(1000, "connection timeout"); } catch {}
    reject(new Error("GOLD WebSocket connection timeout"));
  }, 20_000);
  ws.onopen = async () => {
    clearTimeout(connectTimeout);
    openedAt = Date.now();
    for (const channel of CHANNELS) {
      ws.send(JSON.stringify({ id: randomUUID(), reqType: "sub", dataType: channel }));
      await sleep(350);
    }
    durationTimer = setTimeout(() => closeSocket("DURATION_REACHED"), DURATION_MS);
  };
  ws.onmessage = event => {
    const receivedAt = Date.now();
    let text;
    try { text = decodeWebSocketFrame(event.data); }
    catch { return; }
    if (text.trim() === "Ping") { pingFrames++; try { ws.send("Pong"); pongSent++; } catch {} return; }
    if (text.trim() === "Pong") return;
    let payload;
    try { payload = JSON.parse(text); } catch { return; }
    const channel = payload?.dataType;
    if (channel && stats[channel]) noteFrame(channel, receivedAt);
    const normalized = normalizeMarketMessage(payload, receivedAt, SYMBOL);
    if (normalized.type === "subscription_ack") {
      const s = stats[channel];
      if (s) s.acknowledgements++;
      return;
    }
    if (normalized.type !== "market_data") {
      if (channel && stats[channel]) invalid(channel, normalized.reason || "INVALID_MESSAGE");
      return;
    }
    const s = stats[channel];
    if (s) s.dataFrames++;
    for (const item of normalized.events) {
      if (item.type === "trade") {
        if (previousTradeEventTime !== null && item.eventTime < previousTradeEventTime) tradeOutOfOrderArrivalCount++;
        previousTradeEventTime = item.eventTime;
        if (!dedupe.accept(item.tradeId)) { tradeDuplicates++; continue; }
        if (trades.length >= MAX_TRADES) { closeSocket("trade capacity reached"); return; }
        trades.push({ ...item, receiveIndex: tradeReceiveIndex++ });
      } else if (item.type === "kline_update") {
        const result = klineTracker.observe(item);
        if (!result.accepted) {
          klineRejectedUpdates++;
          invalid(channel, result.reason);
          if (rejectedKlineDiagnostics.length < MAX_KLINE_REJECTIONS) {
            const previous = klineTracker.current;
            rejectedKlineDiagnostics.push({
              reason: result.reason,
              receivedAt: item.receivedAt,
              previous: previous ? {
                openTime: previous.openTime, open: previous.open, high: previous.high,
                low: previous.low, close: previous.close, volume: previous.volume
              } : null,
              incoming: {
                openTime: item.openTime, open: item.open, high: item.high,
                low: item.low, close: item.close, volume: item.volume,
                isFinal: item.isFinal
              }
            });
          }
        }
        else {
          klineGapIntervals += result.gapIntervals ?? 0;
          if (result.finalized) closedKlines.push(result.finalized);
        }
      } else if (item.type === "book_ticker") {
        if (item.updateId !== lastBookUpdateId && bookSnapshots.length < MAX_BOOK) {
          bookSnapshots.push(item);
          lastBookUpdateId = item.updateId;
        }
      } else if (item.type === "depth_snapshot") {
        if (receivedAt - lastDepthSampleAt >= 2_000 && depthSnapshots.length < MAX_DEPTH) {
          depthSnapshots.push(item);
          lastDepthSampleAt = receivedAt;
        }
      }
    }
  };
  ws.onerror = event => { socketError = String(event?.message || "websocket_error"); };
  ws.onclose = event => {
    closed = { code: event.code, reason: event.reason };
    if (stopReason === "RUNNING") stopReason = "SOCKET_CLOSED_EARLY";
    clearTimeout(connectTimeout);
    clearTimeout(durationTimer);
    resolve();
  };
});
let guardTimer = null;
const guardPromise = new Promise((_, reject) => {
  guardTimer = setTimeout(() => reject(new Error("GOLD WebSocket capture timeout")), DURATION_MS + 35_000);
});
captureTimeout = setTimeout(() => {
  try { ws.close(1000, "capture timeout"); } catch {}
}, DURATION_MS + 30_000);
try {
  await Promise.race([done, guardPromise]);
} finally {
  clearTimeout(connectTimeout);
  clearTimeout(durationTimer);
  clearTimeout(captureTimeout);
  clearTimeout(guardTimer);
}
const flow = analyzeTradeFlowTape(trades);
const channelSummary = {};
for (const [channel, s] of Object.entries(stats)) {
  channelSummary[channel] = {
    messages: s.messages, acknowledgements: s.acknowledgements,
    dataFrames: s.dataFrames, invalidFrames: s.invalidFrames,
    invalidReasons: s.invalidReasons, firstReceiveAt: s.firstReceiveAt, lastReceiveAt: s.lastReceiveAt,
    receiveIntervalMs: {
      p50: percentile(s.intervalsMs, .5), p95: percentile(s.intervalsMs, .95), p99: percentile(s.intervalsMs, .99)
    }
  };
}
const generatedAt = new Date().toISOString();
const summary = {
  generatedAt, symbol: SYMBOL, endpoint: URL, configuredCaptureHours: CAPTURE_HOURS,
  durationMs: openedAt ? Date.now() - openedAt : null, stopReason,
  socketError, closed, pingFrames, pongSent, channels: channelSummary,
  tape: {
    uniqueTrades: trades.length, duplicateTradeIds: tradeDuplicates,
    tradeCapacity: MAX_TRADES, bookCapacity: MAX_BOOK, depthCapacity: MAX_DEPTH,
    tradeCapacityReached: trades.length >= MAX_TRADES, bookCapacityReached: bookSnapshots.length >= MAX_BOOK, depthCapacityReached: depthSnapshots.length >= MAX_DEPTH,
    outOfOrderTradeArrivals: tradeOutOfOrderArrivalCount,
    bookTickerSnapshots: bookSnapshots.length, sampledDepthSnapshots: depthSnapshots.length,
    finalizedM1Candles: closedKlines.length,
    klineGapIntervals, klineRejectedUpdates, klineRejectionDiagnostics: rejectedKlineDiagnostics.length
  },
  flowAnalysis: {
    rawTrades: flow.rawTrades, uniqueTrades: flow.uniqueTrades,
    duplicateTradeIds: flow.duplicateTradeIds, outOfOrderArrivalCount: flow.outOfOrderArrivalCount,
    firstTradeTime: flow.firstTradeTime, lastTradeTime: flow.lastTradeTime,
    observedSpanMs: flow.observedSpanMs, anchorStepMs: flow.anchorStepMs,
    warmupMs: flow.warmupMs, forward1mMs: flow.forward1mMs,
    forward5mMs: flow.forward5mMs, sampleCount: flow.sampleCount
  },
  limitations: [
    "One bounded public read-only session; not a continuous availability or latency SLA.",
    "Trade aggressor inference uses BingX buyer-is-maker flag; it is a feature diagnostic, not a directional prediction.",
    "Flow features use only trades at or before each anchor; forward markouts use later LAST_PRICE trades.",
    "Anchors overlap every 15 seconds and are not independent samples.",
    "Best Bid/Ask and sampled depth are observed during the session; they are not guaranteed executable fills and do not establish historical spread, fees, slippage, funding or PnL.",
    "No account access, orders, persistent database writes, Telegram sends or production service changes."
  ]
};
await mkdir("artifacts/gold-gold-ws-flow-probe", { recursive: true });
await writeFile("artifacts/gold-gold-ws-flow-probe/summary.json", JSON.stringify(summary, null, 2) + "\n");
await writeFile("artifacts/gold-gold-ws-flow-probe/market-tape.json", JSON.stringify({
  generatedAt, symbol: SYMBOL, configuredCaptureHours: CAPTURE_HOURS, trades, bookSnapshots, depthSnapshots, closedKlines,
  rejectedKlineDiagnostics, flowSamples: flow.samples
}) + "\n");
process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
