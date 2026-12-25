import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import {
  decodeWebSocketFrame, normalizeMarketMessage, normalizeTradePayload,
  normalizeKlinePayload, normalizeBookTickerPayload, normalizeDepthPayload,
  KlineCloseTracker, TradeDeduplicator
} from './research/websocket-market-normalizer.mjs';

const symbol = 'NCCOGOLD2USD-USDT';
const receivedAt = 1_798_226_723_000;

// Captured raw payload shapes from exact GOLD public WebSocket probe artifact #17868841242.
const observedTrade = { code: 0, dataType: `${symbol}@trade`, data: [{ t: '220425337', q: '0.0007', p: '3646.69', T: 1_798_227_078_243, m: true, s: symbol }, { t: '220425338', q: '0.0006', p: '3646.70', T: 1_798_227_078_243, m: false, s: symbol }] };
const observedKline = { code: 0, dataType: `${symbol}@kline_1m`, s: symbol, data: [{ c: '3646.70', o: '3646.69', h: '3646.70', l: '3646.69', v: '0.1275', T: 1_798_227_060_000 }] };
const observedBook = { code: 0, dataType: `${symbol}@bookTicker`, data: { e: 'bookTicker', u: 883321877, E: 1_798_227_078_591, T: 1_798_227_078_616, s: symbol, b: '3646.69', B: '254.7854', a: '3646.70', A: '67.9187' } };
const observedDepth = { code: 0, dataType: `${symbol}@depth20@500ms`, ts: 1_798_227_079_423, data: { bids: [['3646.69','241.1749'],['3646.68','0.0237']], asks: [['3646.70','58.3683'],['3646.71','29.0872']] } };
for (const observed of [observedTrade, observedKline, observedBook, observedDepth]) {
  assert.equal(normalizeMarketMessage(observed, receivedAt, symbol).type, 'market_data', 'captured GOLD frame must pass channel normalizer');
}
const trade = { code: 0, dataType: `${symbol}@trade`, data: [{ t: '22042349500000000001', T: receivedAt, s: symbol, p: '3646.70', q: '0.0006', m: false }] };
const tradeResult = normalizeTradePayload(trade, receivedAt, symbol);
assert.equal(tradeResult.length, 1);
assert.equal(tradeResult[0].tradeId, '22042349500000000001');
assert.equal(tradeResult[0].price, 3646.7);
assert.equal(normalizeTradePayload({ ...trade, data: [{ ...trade.data[0], t: 22042349500000000001 }] }, receivedAt, symbol), null, 'trade IDs must remain exact strings');
assert.equal(normalizeTradePayload({ ...trade, data: [{ ...trade.data[0], p: 'NaN' }] }, receivedAt, symbol), null);

const kline = { code: 0, dataType: `${symbol}@kline_1m`, s: symbol, data: [{ T: 1_798_226_700_000, o: '3646.68', h: '3646.70', l: '3646.68', c: '3646.70', v: '58.3410' }] };
const klineEvent = normalizeKlinePayload(kline, receivedAt, symbol)[0];
assert.equal(klineEvent.openTime, 1_798_226_700_000);
assert.equal(klineEvent.isFinal, false);
assert.equal(normalizeKlinePayload({ ...kline, data: [{ ...kline.data[0], h: '3646.60' }] }, receivedAt, symbol), null);

const book = { code: 0, dataType: `${symbol}@bookTicker`, data: { s: symbol, b: '3646.69', B: '229.8702', a: '3646.70', A: '93.1929', T: receivedAt } };
assert.equal(normalizeBookTickerPayload(book, receivedAt, symbol).ask, 3646.7);
const observedBookEvent = normalizeBookTickerPayload(observedBook, receivedAt, symbol);
assert.equal(observedBookEvent.updateId, '883321877');
assert.equal(observedBookEvent.eventTimeE, 1_798_227_078_591);
assert.equal(observedBookEvent.eventTime, 1_798_227_078_616);
assert.equal(normalizeBookTickerPayload({ ...book, data: { ...book.data, a: '3646.60' } }, receivedAt, symbol), null);

const depth = { code: 0, dataType: `${symbol}@depth20@500ms`, ts: receivedAt, data: { bids: [['3646.69','229.8702'],['3646.68','0.0203']], asks: [['3646.70','93.1929'],['3646.71','53.5572']] } };
const depthEvent = normalizeDepthPayload(depth, receivedAt, symbol);
assert.equal(depthEvent.sourceBookTime, null, 'limited-depth ts is message-construction time, not source-book time');
assert.equal(depthEvent.bids.length, 2);
assert.equal(normalizeDepthPayload({ ...depth, data: { ...depth.data, bids: [['3646.68','1'],['3646.69','2']] } }, receivedAt, symbol), null);

assert.equal(normalizeMarketMessage({ code: 0, dataType: `${symbol}@trade`, data: null }, receivedAt, symbol).type, 'subscription_ack');
assert.equal(normalizeMarketMessage({ ...trade, code: 9 }, receivedAt, symbol).reason, 'INVALID_CHANNEL_PAYLOAD');
assert.equal(normalizeMarketMessage({ ...trade, dataType: `${symbol}@unknown` }, receivedAt, symbol).reason, 'UNKNOWN_CHANNEL');
const encoded = gzipSync(Buffer.from(JSON.stringify(trade)));
assert.equal(JSON.parse(decodeWebSocketFrame(encoded)).dataType, trade.dataType);
assert.equal(JSON.parse(decodeWebSocketFrame(Buffer.from(JSON.stringify(trade)))).dataType, trade.dataType);

const dedupe = new TradeDeduplicator(2);
assert.equal(dedupe.accept('id-1'), true);
assert.equal(dedupe.accept('id-1'), false);
assert.equal(dedupe.accept('id-2'), true);
assert.equal(dedupe.accept('id-3'), true);
assert.equal(dedupe.accept('id-1'), true, 'bounded FIFO eviction permits old IDs only after capacity eviction');

const tracker = new KlineCloseTracker();
assert.equal(tracker.observe(klineEvent).finalized, null);
const update = { ...klineEvent, high: 3646.72, close: 3646.71, volume: 60, receivedAt: receivedAt + 500 };
assert.equal(tracker.observe(update).finalized, null);
const next = { ...klineEvent, openTime: klineEvent.openTime + 60_000, receivedAt: receivedAt + 60_000 };
const closed = tracker.observe(next);
assert.equal(closed.finalized.openTime, klineEvent.openTime);
assert.equal(closed.finalized.isFinal, true);
assert.equal(closed.gapIntervals, 0);
assert.equal(tracker.observe({ ...next, openTime: next.openTime - 60_000 }).reason, 'OUT_OF_ORDER');
const beforeRejected = { ...tracker.current };
assert.equal(tracker.observe({ ...next, high: next.high - 0.02 }).reason, 'NON_MONOTONIC_ACTIVE_CANDLE', 'a lower active high must be rejected');
assert.deepEqual(tracker.current, beforeRejected, 'rejected candle update must not mutate current state');
assert.equal(tracker.observe({ ...next, low: next.low + 0.02 }).reason, 'NON_MONOTONIC_ACTIVE_CANDLE', 'a higher active low must be rejected');
assert.equal(tracker.observe({ ...next, volume: next.volume - 1 }).reason, 'NON_MONOTONIC_ACTIVE_CANDLE', 'decreasing cumulative volume must be rejected');
assert.equal(tracker.observe({ ...next, open: next.open + 0.01 }).reason, 'NON_MONOTONIC_ACTIVE_CANDLE', 'open price must remain stable within a candle');
const gap = tracker.observe({ ...next, openTime: next.openTime + 180_000 });
assert.equal(gap.gapIntervals, 2);
console.log('websocket-market-normalizer: all tests passed');
