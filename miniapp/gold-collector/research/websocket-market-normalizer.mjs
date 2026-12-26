import { gunzipSync } from 'node:zlib';

const positive = value => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const nonNegative = value => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const safeTimestamp = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;

export function decodeWebSocketFrame(frame) {
  const bytes = Buffer.isBuffer(frame) ? frame : Buffer.from(frame);
  const gzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!gzip) return bytes.toString('utf8');
  return gunzipSync(bytes).toString('utf8');
}

function baseMessage(payload, expectedSymbol, suffix) {
  return Boolean(payload && Number(payload.code) === 0 && payload.dataType === `${expectedSymbol}@${suffix}`);
}

export function normalizeTradePayload(payload, receivedAt, expectedSymbol = 'NCCOGOLD2USD-USDT') {
  if (!baseMessage(payload, expectedSymbol, 'trade') || !Array.isArray(payload.data) || !payload.data.length) return null;
  const normalized = [];
  for (const row of payload.data) {
    const tradeId = typeof row?.t === 'string' ? row.t : '';
    const eventTime = safeTimestamp(row?.T);
    const price = positive(row?.p), quantity = positive(row?.q);
    if (!tradeId || !eventTime || row?.s !== expectedSymbol || price === null || quantity === null || typeof row?.m !== 'boolean') return null;
    normalized.push({ type: 'trade', symbol: expectedSymbol, tradeId, eventTime, price, quantity, buyerIsMaker: row.m, receivedAt });
  }
  return normalized;
}

export function normalizeKlinePayload(payload, receivedAt, expectedSymbol = 'NCCOGOLD2USD-USDT', intervalMs = 60_000) {
  if (!baseMessage(payload, expectedSymbol, 'kline_1m') || payload.s !== expectedSymbol || !Array.isArray(payload.data) || !payload.data.length) return null;
  const normalized = [];
  for (const row of payload.data) {
    const openTime = safeTimestamp(row?.T);
    const open = positive(row?.o), high = positive(row?.h), low = positive(row?.l), close = positive(row?.c);
    const volume = nonNegative(row?.v);
    if (!openTime || openTime % intervalMs !== 0 || open === null || high === null || low === null || close === null || volume === null ||
      high < Math.max(open, close, low) || low > Math.min(open, close, high)) return null;
    normalized.push({ type: 'kline_update', symbol: expectedSymbol, intervalMs, openTime, open, high, low, close, volume, receivedAt, isFinal: false });
  }
  return normalized;
}

export function normalizeBookTickerPayload(payload, receivedAt, expectedSymbol = 'NCCOGOLD2USD-USDT') {
  if (!baseMessage(payload, expectedSymbol, 'bookTicker')) return null;
  const row = Array.isArray(payload.data) ? payload.data[0] : payload.data;
  const eventTime = safeTimestamp(row?.T);
  const eventTimeE = row?.E == null ? null : safeTimestamp(row.E);
  const updateId = row?.u == null ? null : String(row.u);
  const bid = positive(row?.b), bidQty = positive(row?.B), ask = positive(row?.a), askQty = positive(row?.A);
  if (row?.s !== expectedSymbol || !eventTime || bid === null || bidQty === null || ask === null || askQty === null || ask < bid) return null;
  return { type: 'book_ticker', symbol: expectedSymbol, eventTime, eventTimeE, updateId, bid, bidQty, ask, askQty, receivedAt };
}

function normalizeLevels(levels, side) {
  if (!Array.isArray(levels) || !levels.length || levels.length > 20) return null;
  const out = [];
  for (const level of levels) {
    if (!Array.isArray(level) || level.length < 2) return null;
    const price = positive(level[0]), quantity = positive(level[1]);
    if (price === null || quantity === null) return null;
    if (out.length) {
      const previous = out[out.length - 1][0];
      if (side === 'bids' ? previous < price : previous > price) return null;
    }
    out.push([price, quantity]);
  }
  return out;
}

export function normalizeDepthPayload(payload, receivedAt, expectedSymbol = 'NCCOGOLD2USD-USDT') {
  if (!baseMessage(payload, expectedSymbol, 'depth20@500ms')) return null;
  const constructedAt = safeTimestamp(payload.ts);
  const bids = normalizeLevels(payload.data?.bids, 'bids');
  const asks = normalizeLevels(payload.data?.asks, 'asks');
  if (!constructedAt || !bids || !asks || bids[0][0] >= asks[0][0]) return null;
  return { type: 'depth_snapshot', symbol: expectedSymbol, constructedAt, sourceBookTime: null, bids, asks, receivedAt };
}

export function normalizeMarketMessage(payload, receivedAt, expectedSymbol = 'NCCOGOLD2USD-USDT') {
  if (!payload || typeof payload !== 'object') return { type: 'invalid', reason: 'NOT_OBJECT' };
  const channel = payload.dataType;
  if (payload.data == null) {
    if (Number(payload.code) === 0 && typeof channel === 'string' && channel.startsWith(`${expectedSymbol}@`)) {
      return { type: 'subscription_ack', channel, receivedAt };
    }
    return { type: 'invalid', reason: 'EMPTY_DATA_OR_ERROR_ACK' };
  }
  let result = null;
  if (channel === `${expectedSymbol}@trade`) result = normalizeTradePayload(payload, receivedAt, expectedSymbol);
  else if (channel === `${expectedSymbol}@kline_1m`) result = normalizeKlinePayload(payload, receivedAt, expectedSymbol);
  else if (channel === `${expectedSymbol}@bookTicker`) result = normalizeBookTickerPayload(payload, receivedAt, expectedSymbol);
  else if (channel === `${expectedSymbol}@depth20@500ms`) result = normalizeDepthPayload(payload, receivedAt, expectedSymbol);
  else return { type: 'invalid', reason: 'UNKNOWN_CHANNEL' };
  return result ? { type: 'market_data', channel, events: Array.isArray(result) ? result : [result] } : { type: 'invalid', reason: 'INVALID_CHANNEL_PAYLOAD' };
}

export class KlineCloseTracker {
  constructor(intervalMs = 60_000) {
    if (!Number.isSafeInteger(intervalMs) || intervalMs <= 0) throw new TypeError('invalid_interval');
    this.intervalMs = intervalMs;
    this.current = null;
  }
  observe(candle) {
    if (!candle || candle.intervalMs !== this.intervalMs || !Number.isSafeInteger(candle.openTime) || candle.openTime % this.intervalMs !== 0) {
      return { accepted: false, reason: 'INVALID_CANDLE' };
    }
    if (!this.current) {
      this.current = candle;
      return { accepted: true, finalized: null, gapIntervals: 0 };
    }
    if (candle.openTime < this.current.openTime) return { accepted: false, reason: 'OUT_OF_ORDER' };
    if (candle.openTime === this.current.openTime) {
      if (candle.open !== this.current.open || candle.high < this.current.high || candle.low > this.current.low || candle.volume < this.current.volume) {
        return { accepted: false, reason: 'NON_MONOTONIC_ACTIVE_CANDLE' };
      }
      this.current = candle;
      return { accepted: true, finalized: null, gapIntervals: 0 };
    }
    const delta = candle.openTime - this.current.openTime;
    if (delta % this.intervalMs !== 0) return { accepted: false, reason: 'MISALIGNED_CANDLE_GAP' };
    const finalized = { ...this.current, isFinal: true, finalizedAt: candle.receivedAt };
    const gapIntervals = delta / this.intervalMs - 1;
    this.current = candle;
    return { accepted: true, finalized, gapIntervals };
  }
}

export class TradeDeduplicator {
  constructor(maxEntries = 50_000) {
    if (!Number.isSafeInteger(maxEntries) || maxEntries < 1) throw new TypeError('invalid_dedupe_capacity');
    this.maxEntries = maxEntries;
    this.seen = new Map();
  }
  accept(tradeId) {
    if (typeof tradeId !== 'string' || !tradeId) return false;
    if (this.seen.has(tradeId)) return false;
    this.seen.set(tradeId, true);
    if (this.seen.size > this.maxEntries) this.seen.delete(this.seen.keys().next().value);
    return true;
  }
}
