import { createHash, randomUUID } from "node:crypto";
import { gzipSync } from "node:zlib";
import { mkdir, writeFile } from "node:fs/promises";
import {
  decodeWebSocketFrame, normalizeMarketMessage, KlineCloseTracker, TradeDeduplicator
} from "./websocket-market-normalizer.mjs";
import { analyzeTradeFlowTape } from "./analyze-trade-flow-tape.mjs";

export const DEFAULT_SYMBOLS = ["SOL-USDT", "SUI-USDT", "ETH-USDT"];
export const CAPTURE_DURATION_MS = 30 * 60_000;
const WS_URL = "wss://open-api-swap.bingx.com/swap-market";
const MAX_TRADES_PER_SYMBOL = 100_000;
const MAX_BOOK_PER_SYMBOL = 20_000;
const MAX_DEPTH_PER_SYMBOL = 1_000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function resolveCaptureConfig(env = process.env) {
  const symbols = String(env.FORWARD_CAPTURE_SYMBOLS || DEFAULT_SYMBOLS.join(","))
    .split(",").map(x => x.trim()).filter(Boolean);
  if (!symbols.length || new Set(symbols).size !== symbols.length ||
      symbols.some(x => !/^[A-Z0-9]+-USDT$/.test(x)) ||
      symbols.length > 3 || !DEFAULT_SYMBOLS.every(x => symbols.includes(x))) {
    throw new Error("FORWARD_CAPTURE_SYMBOLS must contain SOL-USDT,SUI-USDT,ETH-USDT exactly once");
  }
  const durationMinutes = Number(env.FORWARD_CAPTURE_MINUTES || 30);
  if (!Number.isInteger(durationMinutes) || durationMinutes !== 30) {
    throw new Error("Capture duration is frozen at exactly 30 minutes");
  }
  const sessionId = String(env.FORWARD_CAPTURE_SESSION || "session-01");
  if (!/^session-(0[1-9]|10)$/.test(sessionId)) throw new Error("Invalid pre-registered session ID");
  const outputDir = String(env.FORWARD_CAPTURE_OUT || "artifacts/gold-multiasset-forward-capture");
  if (!outputDir.startsWith("artifacts/") || outputDir.includes("..")) throw new Error("Output must remain under artifacts/");
  return { symbols, durationMs: durationMinutes * 60_000, sessionId, outputDir };
}

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b) => a-b);
  return Number(sorted[Math.floor((sorted.length - 1) * p)].toFixed(1));
}
function makeState(symbol) {
  return {
    symbol,
    channels: Object.fromEntries(["trade","kline_1m","bookTicker","depth20@500ms"].map(name => [name, {
      channel: `${symbol}@${name}`, messages:0, acknowledgements:0, dataFrames:0,
      invalidFrames:0, invalidReasons:{}, firstReceiveAt:null, lastReceiveAt:null, intervalsMs:[]
    }])),
    dedupe: new TradeDeduplicator(200_000),
    klineTracker: new KlineCloseTracker(60_000),
    trades:[], books:[], depths:[], klines:[],
    duplicateTrades:0, outOfOrderTrades:0, previousTradeTime:null,
    klineGapIntervals:0, klineRejected:0, lastDepthSampleAt:0,
    previousBookKey:null, receiveIndex:0
  };
}
function recordChannel(state, channelName, receivedAt) {
  const c = state.channels[channelName];
  c.messages++;
  if (c.lastReceiveAt !== null) c.intervalsMs.push(receivedAt - c.lastReceiveAt);
  c.firstReceiveAt ??= receivedAt;
  c.lastReceiveAt = receivedAt;
}
function markInvalid(state, channelName, reason) {
  const c = state.channels[channelName];
  c.invalidFrames++;
  c.invalidReasons[reason] = (c.invalidReasons[reason] ?? 0) + 1;
}
function channelName(dataType, symbol) {
  const prefix = `${symbol}@`;
  return typeof dataType === "string" && dataType.startsWith(prefix) ? dataType.slice(prefix.length) : null;
}

export async function runCapture(config = resolveCaptureConfig()) {
  const states = new Map(config.symbols.map(s => [s, makeState(s)]));
  const channels = config.symbols.flatMap(s => [
    `${s}@trade`, `${s}@kline_1m`, `${s}@bookTicker`, `${s}@depth20@500ms`
  ]);
  const ws = new WebSocket(WS_URL);
  ws.binaryType = "arraybuffer";
  let openedAt = null, closed = null, socketError = null;
  let pingFrames = 0, pongSent = 0, stopReason = "DURATION_REACHED";
  let durationTimer = null, connectTimer = null, guardTimer = null;
  const startedAt = new Date().toISOString();
  const closeSocket = reason => { stopReason = reason; try { ws.close(1000, reason.slice(0,100)); } catch {} };
  const finished = new Promise((resolve, reject) => {
    connectTimer = setTimeout(() => { try { ws.close(1000,"connect timeout"); } catch {} reject(new Error("BingX public WebSocket connection timeout")); }, 20_000);
    ws.onopen = async () => {
      clearTimeout(connectTimer);
      openedAt = Date.now();
      for (const channel of channels) {
        ws.send(JSON.stringify({ id: randomUUID(), reqType:"sub", dataType:channel }));
        await sleep(180);
      }
      durationTimer = setTimeout(() => closeSocket("DURATION_REACHED"), config.durationMs);
    };
    ws.onmessage = event => {
      const receivedAt = Date.now();
      let decoded;
      try { decoded = decodeWebSocketFrame(event.data); } catch { return; }
      if (decoded.trim() === "Ping") { pingFrames++; try { ws.send("Pong"); pongSent++; } catch {} return; }
      if (decoded.trim() === "Pong") return;
      let payload;
      try { payload = JSON.parse(decoded); } catch { return; }
      const symbol = config.symbols.find(s => typeof payload?.dataType === "string" && payload.dataType.startsWith(`${s}@`));
      if (!symbol) return;
      const state = states.get(symbol);
      const name = channelName(payload.dataType, symbol);
      if (!state.channels[name]) return;
      recordChannel(state, name, receivedAt);
      const normalized = normalizeMarketMessage(payload, receivedAt, symbol);
      if (normalized.type === "subscription_ack") {
        state.channels[name].acknowledgements++;
        return;
      }
      if (normalized.type !== "market_data") {
        markInvalid(state, name, normalized.reason || "INVALID_MESSAGE");
        return;
      }
      state.channels[name].dataFrames++;
      for (const item of normalized.events) {
        if (item.type === "trade") {
          if (state.previousTradeTime !== null && item.eventTime < state.previousTradeTime) state.outOfOrderTrades++;
          state.previousTradeTime = item.eventTime;
          if (!state.dedupe.accept(item.tradeId)) { state.duplicateTrades++; continue; }
          if (state.trades.length >= MAX_TRADES_PER_SYMBOL) { closeSocket("TRADE_CAPACITY_REACHED"); return; }
          state.trades.push({ ...item, receiveIndex:state.receiveIndex++ });
        } else if (item.type === "kline_update") {
          const result = state.klineTracker.observe(item);
          if (!result.accepted) { state.klineRejected++; markInvalid(state,name,result.reason); continue; }
          state.klineGapIntervals += result.gapIntervals ?? 0;
          if (result.finalized) state.klines.push(result.finalized);
        } else if (item.type === "book_ticker") {
          const key = `${item.eventTime}|${item.bid}|${item.ask}|${item.bidQty}|${item.askQty}`;
          if (key !== state.previousBookKey && state.books.length < MAX_BOOK_PER_SYMBOL) {
            state.books.push(item); state.previousBookKey = key;
          }
        } else if (item.type === "depth_snapshot") {
          if (receivedAt - state.lastDepthSampleAt >= 2_000 && state.depths.length < MAX_DEPTH_PER_SYMBOL) {
            state.depths.push(item); state.lastDepthSampleAt = receivedAt;
          }
        }
      }
    };
    ws.onerror = event => { socketError = String(event?.message || "websocket_error"); };
    ws.onclose = event => {
      closed = { code:event.code, reason:event.reason };
      if (stopReason === "DURATION_REACHED" && openedAt !== null && Date.now() - openedAt < config.durationMs - 2_000) stopReason = "SOCKET_CLOSED_EARLY";
      clearTimeout(connectTimer); clearTimeout(durationTimer); resolve();
    };
  });
  const guard = new Promise((_,reject) => {
    guardTimer = setTimeout(() => reject(new Error("Capture exceeded duration guard")), config.durationMs + 35_000);
  });
  try { await Promise.race([finished,guard]); }
  finally {
    clearTimeout(connectTimer);
    clearTimeout(durationTimer);
    clearTimeout(guardTimer);
    try { ws.close(1000,"capture finished"); } catch {}
  }

  const endedAt = new Date().toISOString();
  const perSymbol = {};
  const rawTape = {};
  for (const [symbol,state] of states) {
    const channelsSummary = {};
    for (const [name,c] of Object.entries(state.channels)) {
      channelsSummary[name] = {
        messages:c.messages, acknowledgements:c.acknowledgements, dataFrames:c.dataFrames,
        invalidFrames:c.invalidFrames, invalidReasons:c.invalidReasons,
        firstReceiveAt:c.firstReceiveAt, lastReceiveAt:c.lastReceiveAt,
        receiveIntervalMs:{p50:percentile(c.intervalsMs,.5),p95:percentile(c.intervalsMs,.95),p99:percentile(c.intervalsMs,.99)}
      };
    }
    const flow = analyzeTradeFlowTape(state.trades);
    perSymbol[symbol] = {
      channels:channelsSummary,
      tape:{uniqueTrades:state.trades.length,duplicateTradeIds:state.duplicateTrades,
        outOfOrderTradeArrivals:state.outOfOrderTrades,bookTickerSnapshots:state.books.length,
        sampledDepthSnapshots:state.depths.length,finalizedM1Candles:state.klines.length,
        klineGapIntervals:state.klineGapIntervals,klineRejectedUpdates:state.klineRejected},
      flow:{firstTradeTime:flow.firstTradeTime,lastTradeTime:flow.lastTradeTime,
        observedSpanMs:flow.observedSpanMs,sampleCount:flow.sampleCount,
        rawTrades:flow.rawTrades,uniqueTrades:flow.uniqueTrades}
    };
    rawTape[symbol] = {trades:state.trades,bookSnapshots:state.books,depthSnapshots:state.depths,
      finalizedM1Candles:state.klines,flowSamples:flow.samples};
  }
  const summary = {
    schemaVersion:1,sessionId:config.sessionId,startedAt,endedAt,
    durationMs:openedAt ? Date.now()-openedAt : null,expectedDurationMs:config.durationMs,
    symbols:config.symbols,endpoint:WS_URL,stopReason,socketError,closed,pingFrames,pongSent,
    perSymbol,
    limitations:[
      "This is one bounded 30-minute window; it does not meet the full 10-window / 5-day protocol by itself.",
      "A quiet or low-event session remains valid and is not replaced based on outcomes.",
      "M1 candles are finalized only on the next candle timestamp; the last active candle is excluded.",
      "Depth ts is server message-construction time, not matching-engine/source-book update time.",
      "Public bookTicker and depth snapshots are observations, not guaranteed fills.",
      "No account/private endpoints, orders, DB writes, Worker, Pages, Telegram or production runtime changes."
    ]
  };
  await mkdir(config.outputDir,{recursive:true});
  const tapeBytes = gzipSync(Buffer.from(JSON.stringify(rawTape)));
  await writeFile(`${config.outputDir}/market-tape.json.gz`,tapeBytes);
  const summaryBytes = Buffer.from(JSON.stringify(summary,null,2)+"\n");
  await writeFile(`${config.outputDir}/summary.json`,summaryBytes);
  const manifest = {
    sessionId:config.sessionId,files:{
      "summary.json":createHash("sha256").update(summaryBytes).digest("hex"),
      "market-tape.json.gz":createHash("sha256").update(tapeBytes).digest("hex")
    }
  };
  await writeFile(`${config.outputDir}/manifest.sha256.json`,JSON.stringify(manifest,null,2)+"\n");
  process.stdout.write(JSON.stringify(summary,null,2)+"\n");
  if (stopReason !== "DURATION_REACHED" || socketError) throw new Error(`Capture incomplete: ${stopReason}; ${socketError || "no socket error detail"}`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await runCapture(resolveCaptureConfig());
}
