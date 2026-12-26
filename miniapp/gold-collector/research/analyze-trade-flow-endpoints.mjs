import fs from "node:fs";

const HORIZONS = [1, 3, 5];
const BPS = 10_000;

function quantile(values, q) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position), upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function averageRanks(values) {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const ranks = new Array(values.length);
  for (let i = 0; i < order.length;) {
    let j = i + 1;
    while (j < order.length && order[j].value === order[i].value) j++;
    const rank = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) ranks[order[k].index] = rank;
    i = j;
  }
  return ranks;
}

function correlation(xs, ys) {
  if (xs.length < 2 || xs.length !== ys.length) return null;
  const meanX = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const meanY = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  let covariance = 0, varianceX = 0, varianceY = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - meanX, dy = ys[i] - meanY;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }
  return varianceX && varianceY ? covariance / Math.sqrt(varianceX * varianceY) : null;
}

function summarize(pairs) {
  const xs = pairs.map(pair => pair.imbalance);
  const ys = pairs.map(pair => pair.endpointReturnBps);
  const nonzero = pairs.filter(pair => pair.imbalance !== 0 && pair.endpointReturnBps !== 0);
  const matches = nonzero.filter(pair => Math.sign(pair.imbalance) === Math.sign(pair.endpointReturnBps)).length;
  const absReturns = ys.map(Math.abs);
  return {
    n: pairs.length,
    pearson: correlation(xs, ys),
    spearman: correlation(averageRanks(xs), averageRanks(ys)),
    zeroEndpointReturns: pairs.filter(pair => pair.endpointReturnBps === 0).length,
    signAgreementNonzero: {
      n: nonzero.length, matches,
      rate: nonzero.length ? matches / nonzero.length : null
    },
    absEndpointReturnBps: {
      median: quantile(absReturns, 0.5),
      p90: quantile(absReturns, 0.9),
      p95: quantile(absReturns, 0.95),
      p99: quantile(absReturns, 0.99)
    }
  };
}

function upperBound(trades, timestamp) {
  let low = 0, high = trades.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (trades[middle].eventTime <= timestamp) low = middle + 1;
    else high = middle;
  }
  return low;
}

function buildPairs(capture, horizonMinutes) {
  if (!Array.isArray(capture.trades) || !Array.isArray(capture.flowSamples)) {
    throw new TypeError("capture_requires_trades_and_flowSamples");
  }
  const trades = [...capture.trades].sort((a, b) => a.eventTime - b.eventTime);
  const horizonMs = horizonMinutes * 60_000;
  const pairs = [];
  for (const sample of capture.flowSamples) {
    const imbalance = sample?.flow?.[horizonMinutes + "m"]?.aggressorImbalance;
    const anchorAt = sample?.anchorAt;
    const basePrice = sample?.lastPriceAtAnchor;
    if (!Number.isSafeInteger(anchorAt) || !Number.isFinite(basePrice) || basePrice <= 0 ||
        !Number.isFinite(imbalance)) continue;
    const start = upperBound(trades, anchorAt);
    const end = upperBound(trades, anchorAt + horizonMs);
    if (start >= end) continue;
    const endpoint = trades[end - 1];
    if (!Number.isFinite(endpoint.price) || endpoint.price <= 0) continue;
    pairs.push({
      anchorAt, imbalance,
      endpointReturnBps: (endpoint.price / basePrice - 1) * BPS
    });
  }
  return pairs;
}

export function analyzeEndpointReturnCaptures(captures) {
  if (!Array.isArray(captures) || captures.length === 0) throw new TypeError("captures_required");
  const ids = new Set();
  const perCapture = captures.map((capture, index) => {
    const id = String(capture.id ?? "capture-" + (index + 1));
    if (ids.has(id)) throw new TypeError("duplicate_capture_id");
    ids.add(id);
    const horizons = {};
    for (const horizon of HORIZONS) horizons[horizon + "m"] = summarize(buildPairs(capture, horizon));
    const stride = Math.max(1, Math.ceil(300_000 / (capture.anchorStepMs || 15_000)));
    const fiveMinutePairs = buildPairs(capture, 5);
    const nonOverlapping = fiveMinutePairs.filter((_, i) => i % stride === 0);
    let min = Infinity, max = -Infinity, sum = 0, count = 0;
    for (const trade of capture.trades) {
      if (!Number.isFinite(trade.price) || trade.price <= 0) continue;
      min = Math.min(min, trade.price); max = Math.max(max, trade.price);
      sum += trade.price; count++;
    }
    return {
      id, tradeCount: capture.trades.length, anchorCount: capture.flowSamples.length,
      observedPriceRange: count ? { min, max, rangeBps: (max - min) / (sum / count) * BPS } : null,
      horizons, nonOverlappingFiveMinute: summarize(nonOverlapping),
      nonOverlappingStrideAnchors: stride
    };
  });
  const pooled = {};
  for (const horizon of HORIZONS) pooled[horizon + "m"] =
    summarize(captures.flatMap(capture => buildPairs(capture, horizon)));
  const nonOverlapping = captures.flatMap(capture => {
    const stride = Math.max(1, Math.ceil(300_000 / (capture.anchorStepMs || 15_000)));
    return buildPairs(capture, 5).filter((_, i) => i % stride === 0);
  });
  return {
    method: "past-only aggressor imbalance vs later LAST_PRICE endpoint return; overlapping anchors are dependent",
    captureCount: captures.length, perCapture, pooled,
    pooledNonOverlappingFiveMinute: summarize(nonOverlapping),
    pooledNonOverlappingCount: nonOverlapping.length
  };
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  const paths = process.argv.slice(2);
  if (!paths.length) {
    console.error("Usage: node analyze-trade-flow-endpoints.mjs <market-tape.json> [more captures...]");
    process.exitCode = 2;
  } else {
    const captures = paths.map(path => {
      const tape = JSON.parse(fs.readFileSync(path, "utf8"));
      return { id: path, trades: tape.trades, flowSamples: tape.flowSamples, anchorStepMs: 15_000 };
    });
    process.stdout.write(JSON.stringify(analyzeEndpointReturnCaptures(captures), null, 2) + "\n");
  }
}
