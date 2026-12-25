// Pure manual-entry freshness gate. Research-only: not wired into Worker or Mini App.
export const DEFAULT_MAX_QUOTE_AGE_MS = 2_000;

export function validateManualEntry(forecast, quote, now = Date.now(), options = {}) {
  const maxQuoteAgeMs = options.maxQuoteAgeMs ?? DEFAULT_MAX_QUOTE_AGE_MS;
  const maxSpread = options.maxSpread;
  const reject = reason => ({ ok: false, state: "NO_ENTRY", reason });

  if (!forecast || !["LONG", "SHORT"].includes(forecast.side) ||
      ![forecast.createdAt, forecast.expiresAt, forecast.entryMin, forecast.entryMax,
        forecast.takeProfit, forecast.stopLoss].every(Number.isFinite) ||
      forecast.expiresAt <= forecast.createdAt ||
      forecast.entryMin <= 0 || forecast.entryMax < forecast.entryMin ||
      forecast.takeProfit <= 0 || forecast.stopLoss <= 0 ||
      !Number.isFinite(now)) return reject("INVALID_FORECAST");

  if (now < forecast.createdAt) return reject("FORECAST_FROM_FUTURE");
  if (now >= forecast.expiresAt) return reject("FORECAST_EXPIRED");

  if (!quote || ![quote.bid, quote.ask, quote.observedAt, quote.receivedAt].every(Number.isFinite) ||
      quote.bid <= 0 || quote.ask < quote.bid ||
      !Number.isFinite(maxQuoteAgeMs) || maxQuoteAgeMs < 0 ||
      !Number.isFinite(maxSpread) || maxSpread < 0) return reject("INVALID_QUOTE");

  const quoteAgeMs = now - quote.receivedAt;
  if (quoteAgeMs < 0) return reject("QUOTE_RECEIPT_FROM_FUTURE");
  if (quoteAgeMs > maxQuoteAgeMs) return reject("QUOTE_STALE");
  if (quote.receivedAt < quote.observedAt) return reject("INVALID_EXCHANGE_CLOCK");
  if (quote.receivedAt - quote.observedAt > (options.maxClockDeltaMs ?? 15_000)) {
    return reject("EXCHANGE_CLOCK_SKEW");
  }

  const spread = quote.ask - quote.bid;
  if (spread > maxSpread) return reject("SPREAD_TOO_WIDE");

  // A manual LONG buys at Ask; a manual SHORT sells at Bid.
  const executableEntry = forecast.side === "LONG" ? quote.ask : quote.bid;
  if (executableEntry < forecast.entryMin || executableEntry > forecast.entryMax) {
    return reject("PRICE_OUTSIDE_ENTRY_ZONE");
  }

  const reward = forecast.side === "LONG"
    ? forecast.takeProfit - executableEntry
    : executableEntry - forecast.takeProfit;
  const risk = forecast.side === "LONG"
    ? executableEntry - forecast.stopLoss
    : forecast.stopLoss - executableEntry;
  if (!(reward > 0) || !(risk > 0)) return reject("INVALID_TP_SL_GEOMETRY");

  return {
    ok: true,
    state: "ENTRY_CHECK_PASSED",
    side: forecast.side,
    executableEntry,
    bid: quote.bid,
    ask: quote.ask,
    spread,
    quoteAgeMs,
    observedAt: quote.observedAt,
    receivedAt: quote.receivedAt,
    expiresAt: forecast.expiresAt,
    rewardDistance: reward,
    riskDistance: risk,
    grossRewardRiskRatio: reward / risk,
    // This is a quote/geometry check only. Fees, slippage, funding, fill probability
    // and Telegram/UI transit delay still require separate conservative validation.
    executionScope: "FRESH_QUOTE_AND_ENTRY_GEOMETRY_ONLY"
  };
}
