// Read-only market-behavior observations for the Mini App.
// These are descriptive candidates, never trade signals or claims about participant intent.

function finite(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function validLevels(levels) {
  if (!Array.isArray(levels)) return [];
  return levels.map(level => [finite(level?.[0]), finite(level?.[1])])
    .filter(([price, qty]) => price !== null && qty !== null && price > 0 && qty > 0);
}

export function calculateBookPressure(depth, {
  now = Date.now(),
  maxAgeMs = 10_000
} = {}) {
  const observedAt = Date.parse(depth?.observed_at || "");
  const ageMs = now - observedAt;
  const bids = validLevels(depth?.bids);
  const asks = validLevels(depth?.asks);
  if (!Number.isFinite(observedAt) || ageMs < -5_000 || ageMs > maxAgeMs ||
      bids.length < 20 || asks.length < 20 || bids[0][0] >= asks[0][0] ||
      bids.some((level, index) => index > 0 && level[0] > bids[index - 1][0]) ||
      asks.some((level, index) => index > 0 && level[0] < asks[index - 1][0])) {
    return { available: false, reason: "STALE_OR_INVALID_DEPTH" };
  }
  const notional = rows => rows.reduce((sum, [price, qty]) => sum + price * qty, 0);
  const bid5 = notional(bids.slice(0, 5));
  const ask5 = notional(asks.slice(0, 5));
  const bid20 = notional(bids.slice(0, 20));
  const ask20 = notional(asks.slice(0, 20));
  const imbalance = (bid, ask) => bid + ask > 0 ? (bid - ask) / (bid + ask) : null;
  const bestBid = bids[0][0], bestAsk = asks[0][0];
  const mid = (bestBid + bestAsk) / 2;
  const microprice = (bestAsk * bids[0][1] + bestBid * asks[0][1]) /
    (bids[0][1] + asks[0][1]);
  return {
    available: true,
    ageMs,
    spreadBps: (bestAsk - bestBid) / mid * 10_000,
    bidNotional5: bid5,
    askNotional5: ask5,
    bidNotional20: bid20,
    askNotional20: ask20,
    imbalance5: imbalance(bid5, ask5),
    imbalance20: imbalance(bid20, ask20),
    micropriceOffsetBps: (microprice - mid) / mid * 10_000
  };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function detectLiquiditySweep(candles, {
  now = Date.now(),
  intervalMs = 60_000,
  lookback = 20,
  maxLatestAgeMs = 120_000,
  wickFraction = 0.45
} = {}) {
  if (!Array.isArray(candles) || !Number.isInteger(lookback) || lookback < 5 ||
      !Number.isFinite(intervalMs) || intervalMs <= 0) {
    return { available: false, reason: "INVALID_INPUT" };
  }
  const closed = candles.filter(candle => Number(candle?.time) + intervalMs <= now);
  if (closed.length < lookback + 1) return { available: false, reason: "INSUFFICIENT_CLOSED_BARS" };
  const window = closed.slice(-(lookback + 1));
  const rows = window.map(candle => ({
    time: finite(candle.time), open: finite(candle.open), high: finite(candle.high),
    low: finite(candle.low), close: finite(candle.close)
  }));
  if (rows.some(row => Object.values(row).some(value => value === null) ||
      row.time <= 0 || row.open <= 0 || row.low <= 0 ||
      row.high < Math.max(row.open, row.close, row.low) ||
      row.low > Math.min(row.open, row.close, row.high))) {
    return { available: false, reason: "INVALID_CANDLE" };
  }
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].time - rows[i - 1].time !== intervalMs) {
      return { available: false, reason: "GAPPED_HISTORY" };
    }
  }
  const current = rows.at(-1);
  const ageMs = now - (current.time + intervalMs);
  if (ageMs < 0 || ageMs > maxLatestAgeMs) return { available: false, reason: "STALE_CLOSED_CANDLE" };
  const prior = rows.slice(0, -1);
  const priorHigh = Math.max(...prior.map(row => row.high));
  const priorLow = Math.min(...prior.map(row => row.low));
  const ranges = prior.slice(1).map((row, index) =>
    Math.max(row.high - row.low,
      Math.abs(row.high - prior[index].close),
      Math.abs(row.low - prior[index].close)));
  const typicalRange = median(ranges.filter(value => value > 0));
  const range = current.high - current.low;
  if (!Number.isFinite(typicalRange) || typicalRange <= 0 || range <= 0) {
    return { available: false, reason: "INVALID_RANGE_BASELINE" };
  }
  const upperWick = current.high - Math.max(current.open, current.close);
  const lowerWick = Math.min(current.open, current.close) - current.low;
  const candidates = [];
  if (current.high > priorHigh && current.close < priorHigh &&
      upperWick / range >= wickFraction) {
    const overshoot = current.high - priorHigh;
    candidates.push({
      type: "UPPER_SWEEP_RECLAIM_CANDIDATE", side: "SHORT",
      level: priorHigh, overshootBps: overshoot / priorHigh * 10_000,
      overshootAtr: overshoot / typicalRange, wickFraction: upperWick / range
    });
  }
  if (current.low < priorLow && current.close > priorLow &&
      lowerWick / range >= wickFraction) {
    const overshoot = priorLow - current.low;
    candidates.push({
      type: "LOWER_SWEEP_RECLAIM_CANDIDATE", side: "LONG",
      level: priorLow, overshootBps: overshoot / priorLow * 10_000,
      overshootAtr: overshoot / typicalRange, wickFraction: lowerWick / range
    });
  }
  return {
    available: true,
    barTime: current.time,
    ageMs,
    priorHigh,
    priorLow,
    candidates
  };
}


export function calculateTradeFlow(snapshot, {
  now = Date.now(),
  maxLatestAgeMs = 30_000
} = {}) {
  const items = snapshot?.items;
  const latestTradeAt = finite(snapshot?.latest_trade_at);
  const ageMs = latestTradeAt === null ? null : now - latestTradeAt;
  if (!Array.isArray(items) || !items.length || latestTradeAt === null ||
      ageMs < -5_000 || ageMs > maxLatestAgeMs) {
    return { available: false, reason: "STALE_OR_EMPTY_TRADE_TAPE" };
  }
  const ids = new Set();
  let buyNotional = 0, sellNotional = 0, previousTime = -Infinity;
  for (const trade of items) {
    const id = String(trade?.id ?? "").trim();
    const quoteQty = finite(trade?.quote_qty);
    const time = finite(trade?.time);
    const side = trade?.aggressor_side;
    if (!id || ids.has(id) || quoteQty === null || quoteQty <= 0 ||
        time === null || time <= 0 || time < previousTime ||
        !["BUY", "SELL"].includes(side)) {
      return { available: false, reason: "INVALID_OR_DUPLICATE_TRADE" };
    }
    ids.add(id);
    previousTime = time;
    if (side === "BUY") buyNotional += quoteQty;
    else sellNotional += quoteQty;
  }
  const totalNotional = buyNotional + sellNotional;
  if (!Number.isFinite(totalNotional) || totalNotional <= 0) {
    return { available: false, reason: "EMPTY_TRADE_NOTIONAL" };
  }
  return {
    available: true,
    ageMs,
    sampleSize: items.length,
    buyNotional,
    sellNotional,
    cvd: buyNotional - sellNotional,
    deltaRatio: (buyNotional - sellNotional) / totalNotional,
    buyShare: buyNotional / totalNotional
  };
}
