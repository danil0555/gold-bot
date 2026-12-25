import { gunzipSync } from "node:zlib";

const SYMBOL = "NCCOGOLD2USD-USDT";
const CHANNEL = `${SYMBOL}@bookTicker`;
const WS_URL = "wss://open-api-swap.bingx.com/swap-market";
const SESSION_COUNT = 3;
const SESSION_DURATION_MS = 20_000;
const RECONNECT_DELAY_MS = 1_500;

function decodeFrame(data) {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return gunzipSync(Buffer.from(data)).toString("utf8");
  if (ArrayBuffer.isView(data)) {
    return gunzipSync(Buffer.from(data.buffer, data.byteOffset, data.byteLength)).toString("utf8");
  }
  throw new Error("Unsupported WebSocket frame type");
}

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}

const aggregate = {
  symbol: SYMBOL,
  channel: CHANNEL,
  sessionCount: SESSION_COUNT,
  sessionDurationMs: SESSION_DURATION_MS,
  connectedSessions: 0,
  acknowledgedSessions: 0,
  pings: 0,
  pongsSent: 0,
  dataMessages: 0,
  validQuotes: 0,
  malformedQuotes: 0,
  bidAskChanges: 0,
  unchangedTopOfBookUpdates: 0,
  duplicateEventTimestamps: 0,
  outOfOrderEventTimestamps: 0,
  errors: [],
  receiveIntervalsMs: [],
  receiveMinusEventMs: [],
  eventTimestampFields: [],
  firstQuote: null,
  lastQuote: null,
  sessions: []
};

const uniqueTop = new Set();
let lastEventTimestamp = null;
let lastTop = null;

async function runSession(index) {
  return new Promise(resolve => {
    const session = {
      index,
      connected: false,
      subscribed: false,
      acknowledgements: 0,
      dataMessages: 0,
      validQuotes: 0,
      malformedQuotes: 0,
      lastReceiveAt: null,
      bidAskChanges: 0,
      pings: 0,
      pongsSent: 0,
      errors: [],
      receiveIntervalsMs: [],
      receiveMinusEventMs: [],
      close: null,
      firstQuote: null,
      lastQuote: null
    };

    let ws;
    let settled = false;
    let timer;
    let closeWait;

    const settle = reason => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      session.close = reason;
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        resolve(session);
        return;
      }
      try { ws.close(1000, "read-only probe session complete"); } catch {}
      closeWait = setTimeout(() => resolve(session), 1_500);
    };

    try {
      ws = new WebSocket(WS_URL);
      ws.binaryType = "arraybuffer";
    } catch (error) {
      session.errors.push("CONNECT_CREATE:" + String(error).slice(0, 160));
      settle("CONNECT_FAILED");
      return;
    }

    ws.addEventListener("open", () => {
      session.connected = true;
      aggregate.connectedSessions += 1;
      ws.send(JSON.stringify({
        id: `gold-readonly-probe-${index}`,
        reqType: "sub",
        dataType: CHANNEL
      }));
    });

    ws.addEventListener("message", event => {
      const receivedAt = Date.now();
      let decoded;
      try { decoded = decodeFrame(event.data).trim(); }
      catch (error) {
        session.errors.push("FRAME_DECODE:" + String(error).slice(0, 160));
        return;
      }

      if (decoded === "Ping") {
        session.pings += 1;
        aggregate.pings += 1;
        ws.send("Pong");
        session.pongsSent += 1;
        aggregate.pongsSent += 1;
        return;
      }

      let message;
      try { message = JSON.parse(decoded); }
      catch {
        session.errors.push("NON_JSON_FRAME:" + decoded.slice(0, 100));
        return;
      }

      if (message.id === `gold-readonly-probe-${index}`) {
        session.acknowledgements += 1;
        if (message.code === 0) {
          session.subscribed = true;
          if (session.acknowledgements === 1) aggregate.acknowledgedSessions += 1;
        } else {
          session.errors.push("SUBSCRIPTION_REJECTED:" + String(message.code) + ":" + String(message.msg ?? ""));
        }
      }

      if (message.dataType !== CHANNEL) return;
      session.dataMessages += 1;
      aggregate.dataMessages += 1;
      if (message.code !== undefined && message.code !== 0) {
        session.errors.push("STREAM_ERROR:" + String(message.code) + ":" + String(message.msg ?? ""));
        return;
      }

      const d = message.data ?? message;
      const bid = Number(d.b ?? d.bidPrice);
      const ask = Number(d.a ?? d.askPrice);
      const eventTime = Number(d.T ?? d.E);
      if (!(Number.isFinite(bid) && bid > 0 && Number.isFinite(ask) && ask >= bid)) {
        session.malformedQuotes += 1;
        aggregate.malformedQuotes += 1;
        return;
      }

      session.validQuotes += 1;
      aggregate.validQuotes += 1;
      if (session.lastReceiveAt !== null) session.receiveIntervalsMs.push(receivedAt - session.lastReceiveAt);
      session.lastReceiveAt = receivedAt;
      const top = bid + "/" + ask;
      uniqueTop.add(top);
      if (lastTop !== null && lastTop !== top) {
        session.bidAskChanges += 1;
        aggregate.bidAskChanges += 1;
      } else if (lastTop === top) {
        aggregate.unchangedTopOfBookUpdates += 1;
      }
      lastTop = top;

      if (Number.isFinite(eventTime) && eventTime > 0) {
        aggregate.eventTimestampFields.push(d.T !== undefined ? "data.T" : "data.E");
        if (lastEventTimestamp !== null) {
          if (eventTime === lastEventTimestamp) aggregate.duplicateEventTimestamps += 1;
          if (eventTime < lastEventTimestamp) aggregate.outOfOrderEventTimestamps += 1;
        }
        lastEventTimestamp = Math.max(lastEventTimestamp ?? eventTime, eventTime);
        const delta = receivedAt - eventTime;
        session.receiveMinusEventMs.push(delta);
        aggregate.receiveMinusEventMs.push(delta);
      }

      const quote = {
        bid, ask,
        eventTime: Number.isFinite(eventTime) ? eventTime : null,
        receivedAt
      };
      if (!session.firstQuote) session.firstQuote = quote;
      session.lastQuote = quote;
      if (!aggregate.firstQuote) aggregate.firstQuote = { ...quote, session: index };
      aggregate.lastQuote = { ...quote, session: index };
    });

    ws.addEventListener("error", () => {
      session.errors.push("WEBSOCKET_ERROR");
    });

    ws.addEventListener("close", event => {
      clearTimeout(timer);
      clearTimeout(closeWait);
      if (!settled) {
        settled = true;
        session.close = { code: event.code, reason: event.reason || "REMOTE_CLOSE" };
      }
      resolve(session);
    });

    timer = setTimeout(() => settle("SESSION_WINDOW_COMPLETE"), SESSION_DURATION_MS);
  });
}

async function fetchPublic(path) {
  const response = await fetch("https://open-api.bingx.com" + path, {
    method: "GET",
    headers: { "X-SOURCE-KEY": "BX-AI-SKILL" },
    signal: AbortSignal.timeout(10_000)
  });
  const body = await response.json();
  return { httpStatus: response.status, ...body };
}

async function readOnlyRestCrossCheck() {
  const result = {};
  const query = "?symbol=" + encodeURIComponent(SYMBOL);
  try {
    result.contract = await fetchPublic("/openApi/swap/v2/quote/contracts" + query);
    const raw = result.contract.data;
    const item = Array.isArray(raw) ? raw.find(x => x.symbol === SYMBOL) : raw;
    result.contractSummary = item ? {
      symbol: item.symbol, status: item.status,
      apiStateOpen: item.apiStateOpen, apiStateClose: item.apiStateClose,
      brokerState: item.brokerState, contractType: item.contractType,
      size: item.size, feeRate: item.feeRate,
      makerFeeRate: item.makerFeeRate, takerFeeRate: item.takerFeeRate,
      tradeMinQuantity: item.tradeMinQuantity, tradeMinUSDT: item.tradeMinUSDT
    } : null;
  } catch (error) { result.contractError = String(error).slice(0, 200); }

  await new Promise(resolve => setTimeout(resolve, 1_200));
  try {
    result.tradingSchedule = await fetchPublic("/openApi/swap/v1/quote/tradingSchedule" + query);
    const raw = result.tradingSchedule.data;
    const item = Array.isArray(raw) ? raw.find(x => x.symbol === SYMBOL) : null;
    if (item) {
      const now = Date.now();
      const sessions = Array.isArray(item.sessions) ? item.sessions : [];
      const current = sessions.find(x => x.startTime <= now && now < x.endTime);
      const nextRegular = sessions.find(x => x.type === "REGULAR" && x.startTime > now);
      result.tradingScheduleSummary = {
        symbol: item.symbol, marketStatus: item.marketStatus, timeZone: item.timeZone,
        sessionCount: sessions.length, currentSessionType: current?.type ?? null,
        nextRegularStartTime: nextRegular?.startTime ?? null,
        nextRegularEndTime: nextRegular?.endTime ?? null
      };
    } else { result.tradingScheduleSummary = null; }
  } catch (error) { result.tradingScheduleError = String(error).slice(0, 200); }

  await new Promise(resolve => setTimeout(resolve, 1_200));
  try {
    result.bookTicker = await fetchPublic("/openApi/swap/v2/quote/bookTicker" + query);
    const raw = result.bookTicker.data;
    const item = Array.isArray(raw) ? raw.find(x => x.symbol === SYMBOL) : (raw?.book_ticker ?? raw);
    if (item) {
      const bid = Number(item.bidPrice ?? item.bid_price), ask = Number(item.askPrice ?? item.ask_price), time = Number(item.time);
      result.bookTickerSummary = {
        symbol: item.symbol, bid, ask,
        time: Number.isFinite(time) ? time : null,
        ageAtReadMs: Number.isFinite(time) ? Date.now() - time : null
      };
      if (aggregate.lastQuote && Number.isFinite(bid) && Number.isFinite(ask)) {
        result.wsRestPriceDifference = {
          bidAbs: Math.abs(aggregate.lastQuote.bid - bid),
          askAbs: Math.abs(aggregate.lastQuote.ask - ask)
        };
      }
    } else { result.bookTickerSummary = null; }
  } catch (error) { result.bookTickerError = String(error).slice(0, 200); }

  await new Promise(resolve => setTimeout(resolve, 1_200));
  try {
    result.depth = await fetchPublic("/openApi/swap/v2/quote/depth" + query + "&limit=20");
    const raw = result.depth.data;
    if (raw && Array.isArray(raw.bids) && Array.isArray(raw.asks)) {
      result.depthSummary = {
        timestamp: Number(raw.T) || null,
        ageAtReadMs: Number(raw.T) > 0 ? Date.now() - Number(raw.T) : null,
        topBids: raw.bids.slice(0, 5),
        topAsks: raw.asks.slice(0, 5)
      };
    } else { result.depthSummary = null; }
  } catch (error) { result.depthError = String(error).slice(0, 200); }

  await new Promise(resolve => setTimeout(resolve, 1_200));
  try {
    result.premiumIndex = await fetchPublic("/openApi/swap/v2/quote/premiumIndex" + query);
    const raw = result.premiumIndex.data;
    const item = Array.isArray(raw) ? raw.find(x => x.symbol === SYMBOL) : raw;
    result.premiumIndexSummary = item ? {
      symbol: item.symbol,
      markPrice: Number(item.markPrice) || null,
      indexPrice: Number(item.indexPrice) || null,
      lastFundingRate: Number.isFinite(Number(item.lastFundingRate)) ? Number(item.lastFundingRate) : null,
      nextFundingTime: Number(item.nextFundingTime) || null,
      msToNextFunding: Number(item.nextFundingTime) > 0 ? Number(item.nextFundingTime) - Date.now() : null
    } : null;
  } catch (error) { result.premiumIndexError = String(error).slice(0, 200); }

  try {
    const localBefore = Date.now();
    result.serverTime = await fetchPublic("/openApi/swap/v2/server/time");
    const localAfter = Date.now();
    const serverTime = Number(result.serverTime.data?.serverTime);
    if (Number.isFinite(serverTime)) {
      result.serverClockSummary = {
        serverTime,
        roundTripMs: localAfter - localBefore,
        offsetFromLocalMidpointMs: serverTime - ((localBefore + localAfter) / 2)
      };
      if (result.bookTickerSummary?.ageAtReadMs != null) {
        result.bookTickerSummary.clockAdjustedAgeMs =
          result.bookTickerSummary.ageAtReadMs + result.serverClockSummary.offsetFromLocalMidpointMs;
      }
      if (result.depthSummary?.ageAtReadMs != null) {
        result.depthSummary.clockAdjustedAgeMs =
          result.depthSummary.ageAtReadMs + result.serverClockSummary.offsetFromLocalMidpointMs;
      }
    }
  } catch (error) { result.serverTimeError = String(error).slice(0, 200); }

  try {
    result.ticker = await fetchPublic("/openApi/swap/v2/quote/ticker" + query);
    const raw = result.ticker.data;
    const item = Array.isArray(raw) ? raw.find(x => x.symbol === SYMBOL) : raw;
    if (item) {
      const volume = Number(item.volume), quoteVolume = Number(item.quoteVolume);
      const lastPrice = Number(item.lastPrice);
      result.tickerSummary = {
        symbol: item.symbol, lastPrice,
        volume, quoteVolume,
        impliedQuotePerBaseUnit: Number.isFinite(volume * lastPrice) && volume > 0
          ? quoteVolume / (volume * lastPrice) : null
      };
    } else { result.tickerSummary = null; }
  } catch (error) { result.tickerError = String(error).slice(0, 200); }
  return result;
}

for (let index = 1; index <= SESSION_COUNT; index += 1) {
  const session = await runSession(index);
  aggregate.sessions.push(session);
  aggregate.errors.push(...session.errors.map(error => `session-${index}:${error}`));
  aggregate.receiveIntervalsMs.push(...session.receiveIntervalsMs);
  if (index < SESSION_COUNT) await new Promise(resolve => setTimeout(resolve, RECONNECT_DELAY_MS));
}

const restCrossCheck = await readOnlyRestCrossCheck();

const output = {
  ...aggregate,
  restCrossCheck,
  uniqueTopOfBookStates: uniqueTop.size,
  p50ReceiveIntervalMs: percentile(aggregate.receiveIntervalsMs, 0.50),
  p95ReceiveIntervalMs: percentile(aggregate.receiveIntervalsMs, 0.95),
  p99ReceiveIntervalMs: percentile(aggregate.receiveIntervalsMs, 0.99),
  p50ReceiveMinusEventMs: percentile(aggregate.receiveMinusEventMs, 0.50),
  p95ReceiveMinusEventMs: percentile(aggregate.receiveMinusEventMs, 0.95),
  p99ReceiveMinusEventMs: percentile(aggregate.receiveMinusEventMs, 0.99),
  timestampSemanticsNote: "Receive-minus-data.T is a measured timestamp delta, not proof of source order-book age."
};
console.log("BINGX_GOLD_WS_PROBE_RESULT=" + JSON.stringify(output));
if (aggregate.acknowledgedSessions !== SESSION_COUNT) process.exitCode = 1;
