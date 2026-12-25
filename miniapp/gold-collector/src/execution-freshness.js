import { validateManualEntrySnapshot, calculateManualOrderSizing, estimateDepthExecution } from "../manual-entry-freshness.mjs";

const SYMBOL = "NCCOGOLD2USD-USDT";
const CONTRACTS_URL = "https://open-api.bingx.com/openApi/swap/v2/quote/contracts?symbol=" + SYMBOL;
const SCHEDULE_URL = "https://open-api.bingx.com/openApi/swap/v1/quote/tradingSchedule?symbol=" + SYMBOL;
const SERVER_TIME_URL = "https://open-api.bingx.com/openApi/swap/v2/server/time";
const BOOK_TICKER_URL = "https://open-api.bingx.com/openApi/swap/v2/quote/bookTicker?symbol=" + SYMBOL;
const DEPTH_URL = "https://open-api.bingx.com/openApi/swap/v2/quote/depth?symbol=" + SYMBOL + "&limit=20";
const PREMIUM_INDEX_URL = "https://open-api.bingx.com/openApi/swap/v2/quote/premiumIndex?symbol=" + SYMBOL;
const MAX_FUNDING_DATA_AGE_MS = 60_000;
const FUNDING_HOLD_BUFFER_MS = 5 * 60_000;
const MAX_QUOTE_AGE_MS = 2_000;
const MAX_DEPTH_AGE_MS = 2_000;
const MAX_SNAPSHOT_SKEW_MS = 1_500;
const MAX_CLOCK_SKEW_MS = 15_000;
const MAX_SERVER_TIME_RTT_MS = 2_000;

async function readJson(fetcher, url) {
  const response = await fetcher(url, {
    method: "GET",
    headers: { Accept: "application/json", "X-SOURCE-KEY": "BX-AI-SKILL" },
    signal: AbortSignal.timeout(5_000)
  });
  const payload = await response.json();
  if (!response.ok || String(payload?.code) !== "0") {
    const error = new Error("bingx_public_read_failed");
    error.retryable = response.status === 429 || response.status >= 500 ||
      String(payload?.code) === "100410";
    error.code = payload?.code ?? response.status;
    throw error;
  }
  return payload;
}

function resultFailure(reason, retryable = false, details = {}) {
  return { ok: false, state: "NO_ENTRY", reason, retryable, ...details };
}


/**
 * Read-only final quote/depth check immediately before a Telegram alert is sent.
 * It never creates or submits an exchange order. The Mini App must revalidate
 * again after Telegram delivery because transport/display delay is uncontrolled.
 */
export async function validateForecastForDelivery(db, forecastRow, now = Date.now(), fetcher = fetch, notionalUsdt = null) {
  if (!db || !forecastRow || !Number.isFinite(now)) return resultFailure("INVALID_VALIDATION_INPUT");
  if (forecastRow.status !== "SIGNAL") return resultFailure("FORECAST_NOT_SIGNAL");
  const forecast = {
    createdAt: Number(forecastRow.created_at),
    expiresAt: Number(forecastRow.expires_at),
    side: forecastRow.side,
    entryMin: Number(forecastRow.entry_min),
    entryMax: Number(forecastRow.entry_max),
    takeProfit: Number(forecastRow.take_profit),
    stopLoss: Number(forecastRow.stop_loss)
  };
  if (!Number.isFinite(forecast.expiresAt) || forecast.expiresAt <= now) {
    return resultFailure("FORECAST_EXPIRED");
  }
  if (notionalUsdt !== null &&
      (!Number.isFinite(notionalUsdt) || notionalUsdt < 2 || notionalUsdt > 5_000)) {
    return resultFailure("INVALID_POSITION_NOTIONAL");
  }

  let specs;
  try {
    specs = await db.prepare(
      "SELECT contract_size, quantity_precision, price_precision, taker_fee_rate, min_quantity, min_notional_usdt, collected_at FROM contract_specs WHERE symbol = ? LIMIT 1"
    ).bind(SYMBOL).first();
  } catch {
    return resultFailure("CONTRACT_SPECS_UNAVAILABLE", true);
  }
  if (!specs) return resultFailure("CONTRACT_SPECS_UNAVAILABLE");
  const specsAge = now - Number(specs.collected_at);
  const precision = Number(specs.price_precision);
  if (!Number.isFinite(specsAge) || specsAge < 0 || specsAge > 24 * 60 * 60 * 1000) {
    return resultFailure("CONTRACT_SPECS_STALE");
  }
  if (specs.price_precision == null || !Number.isInteger(precision) || precision < 0 || precision > 12) {
    return resultFailure("CONTRACT_SPECS_INCOMPLETE");
  }

  try {
    const [schedulePayload, serverTimeBefore] = await Promise.all([
      readJson(fetcher, SCHEDULE_URL),
      (async () => {
        const before = Date.now();
        const payload = await readJson(fetcher, SERVER_TIME_URL);
        const after = Date.now();
        return {
          serverTime: Number(payload?.data?.serverTime),
          roundTripMs: after - before,
          localMidpoint: (before + after) / 2
        };
      })()
    ]);
    const scheduleRows = Array.isArray(schedulePayload.data) ? schedulePayload.data : [];
    const schedule = scheduleRows.find(row => row?.symbol === SYMBOL);
    const currentSession = Array.isArray(schedule?.sessions)
      ? schedule.sessions.find(session =>
          Number(session.startTime) <= serverTimeBefore.serverTime &&
          serverTimeBefore.serverTime < Number(session.endTime))
      : null;
    if (!schedule || schedule.marketStatus !== "open" || currentSession?.type !== "REGULAR") {
      return resultFailure("GOLD_MARKET_NOT_OPEN", false, {
        marketStatus: schedule?.marketStatus ?? null,
        sessionType: currentSession?.type ?? null
      });
    }
    const offsetMs = serverTimeBefore.serverTime - serverTimeBefore.localMidpoint;
    if (!Number.isFinite(offsetMs) || Math.abs(offsetMs) > MAX_CLOCK_SKEW_MS ||
        !Number.isFinite(serverTimeBefore.roundTripMs) ||
        serverTimeBefore.roundTripMs > MAX_SERVER_TIME_RTT_MS) {
      return resultFailure("EXCHANGE_CLOCK_UNTRUSTED", true);
    }

    // Funding data is informational for this check. BingX documents lastFundingRate
    // as the latest updated rate, not a guaranteed estimate of the next settlement.
    const fundingPayload = await readJson(fetcher, PREMIUM_INDEX_URL);
    const fundingReceivedAt = Date.now();
    const funding = fundingPayload?.data;
    const fundingUpdateTime = Number(funding?.updateTime);
    const fundingRate = Number(funding?.lastFundingRate);
    const nextFundingTime = Number(funding?.nextFundingTime);
    const fundingIntervalHours = Number(funding?.fundingIntervalHours);
    const markPrice = Number(funding?.markPrice);
    if (funding?.symbol !== SYMBOL ||
        ![fundingUpdateTime, fundingRate, nextFundingTime, fundingIntervalHours, markPrice].every(Number.isFinite) ||
        fundingUpdateTime <= 0 || fundingRate < -1 || fundingRate > 1 ||
        nextFundingTime <= 0 || ![1, 2, 4, 8].includes(fundingIntervalHours) || markPrice <= 0) {
      return resultFailure("FUNDING_DATA_INVALID", true);
    }
    const fundingAgeRawMs = fundingReceivedAt - (fundingUpdateTime - offsetMs);
    // Exchange/local clock mapping is bounded by the measured server-time RTT.
    // A sub-RTT negative age is normal timestamp quantization, not proof of future data.
    if (fundingAgeRawMs < -Math.max(250, serverTimeBefore.roundTripMs) ||
        fundingAgeRawMs > MAX_FUNDING_DATA_AGE_MS ||
        nextFundingTime <= serverTimeBefore.serverTime) {
      return resultFailure("FUNDING_DATA_STALE", true, { fundingAgeMs: fundingAgeRawMs });
    }
    const fundingAgeMs = Math.max(0, fundingAgeRawMs);
    const fundingCoverageUntil = forecast.expiresAt + FUNDING_HOLD_BUFFER_MS;
    const fundingSettlementWithinWindow = nextFundingTime - offsetMs <= fundingCoverageUntil;
    const fundingStatus = fundingSettlementWithinWindow
      ? "SETTLEMENT_MAY_OCCUR_BEFORE_HORIZON_END"
      : "NO_SETTLEMENT_WITHIN_SIGNAL_HORIZON_PLUS_BUFFER";

    // Read depth first, then the executable top-of-book last. This keeps the
    // LONG Ask / SHORT Bid snapshot as fresh as possible when the response arrives.
    const depthPayload = await readJson(fetcher, DEPTH_URL);
    const depthReceivedAt = Date.now();
    const depthData = depthPayload?.data;
    const depthServerTime = Number(depthData?.T);
    if (!Array.isArray(depthData?.bids) || !Array.isArray(depthData?.asks) ||
        !depthData.bids.length || !depthData.asks.length || !Number.isFinite(depthServerTime) ||
        depthServerTime <= 0) {
      return resultFailure("INVALID_BINGX_DEPTH", true);
    }

    // Respect BingX's per-IP 1 request/second limit before the final bookTicker.
    await new Promise(resolve => setTimeout(resolve, 1_200));
    const bookPayload = await readJson(fetcher, BOOK_TICKER_URL);
    const quoteReceivedAt = Date.now();
    const book = bookPayload?.data?.book_ticker;
    const bid = Number(book?.bid_price), ask = Number(book?.ask_price);
    const bidQty = Number(book?.bid_qty), askQty = Number(book?.ask_qty);
    const quoteServerTime = Number(book?.time);
    if (![bid, ask, bidQty, askQty, quoteServerTime].every(Number.isFinite) ||
        bid <= 0 || ask < bid || bidQty <= 0 || askQty <= 0 || quoteServerTime <= 0) {
      return resultFailure("INVALID_BINGX_BOOK_TICKER", true);
    }

    const quote = {
      bid, ask,
      observedAt: quoteServerTime - offsetMs,
      receivedAt: quoteReceivedAt
    };
    const depth = {
      bids: depthData.bids,
      asks: depthData.asks,
      observedAt: depthServerTime - offsetMs,
      receivedAt: depthReceivedAt
    };
    const validatedAt = Date.now();
    const finalFundingAgeMs = validatedAt - (fundingUpdateTime - offsetMs);
    if (finalFundingAgeMs < 0 || finalFundingAgeMs > MAX_FUNDING_DATA_AGE_MS) {
      return resultFailure("FUNDING_DATA_STALE", true, { fundingAgeMs: finalFundingAgeMs });
    }
    const check = validateManualEntrySnapshot(forecast, quote, depth, validatedAt, {
      quote: {
        maxQuoteAgeMs: MAX_QUOTE_AGE_MS,
        maxClockDeltaMs: MAX_CLOCK_SKEW_MS,
        maxSpread: 5 * (10 ** -precision)
      },
      depth: {
        maxDepthAgeMs: MAX_DEPTH_AGE_MS,
        maxSnapshotSkewMs: MAX_SNAPSHOT_SKEW_MS,
        maxClockDeltaMs: MAX_CLOCK_SKEW_MS,
        priceTolerance: 10 ** -(precision + 2)
      }
    });
    if (!check.ok) return resultFailure(check.reason, false, {
      quoteAgeMs: check.quoteAgeMs ?? null,
      depthAgeMs: validatedAt - depthReceivedAt,
      marketStatus: schedule.marketStatus
    });

    const result = {
      ok: true,
      state: "PRE_SEND_ENTRY_SNAPSHOT_VALIDATED",
      forecastId: String(forecastRow.forecast_id),
      side: forecast.side,
      bid, ask,
      spread: ask - bid,
      executableEntry: check.executableEntry,
      quoteAgeMs: check.quoteAgeMs,
      depthAgeMs: validatedAt - depthReceivedAt,
      snapshotSkewMs: check.depthSnapshot.snapshotSkewMs,
      validatedAt,
      expiresAt: forecast.expiresAt,
      marketStatus: schedule.marketStatus,
      sessionType: currentSession.type,
      funding: {
        markPrice,
        latestFundingRate: fundingRate,
        nextFundingTime: nextFundingTime - offsetMs,
        fundingIntervalHours,
        updateAgeMs: finalFundingAgeMs,
        fundingStatus,
        rateIsNotGuaranteedForNextSettlement: true,
        sidePaymentDirection: fundingRate > 0
          ? (forecast.side === "LONG" ? "LONG_PAYS_SHORT" : "SHORT_RECEIVES_FROM_LONG")
          : fundingRate < 0
            ? (forecast.side === "SHORT" ? "SHORT_PAYS_LONG" : "LONG_RECEIVES_FROM_SHORT")
            : "ZERO_LATEST_RATE"
      },
      warning: "Telegram transit can make this snapshot stale; user-side Mini App revalidation is mandatory."
    };
    if (fundingSettlementWithinWindow) {
      return resultFailure("FUNDING_SETTLEMENT_WITHIN_HOLD_WINDOW", false, {
        funding: result.funding,
        forecastId: result.forecastId,
        expiresAt: result.expiresAt
      });
    }
    if (notionalUsdt !== null) {
      const requiredSpecFields = [
        specs?.contract_size, specs?.quantity_precision,
        specs?.min_quantity, specs?.min_notional_usdt
      ];
      if (requiredSpecFields.some(value => value === null || value === undefined || value === "")) {
        return resultFailure("CONTRACT_SPECS_INCOMPLETE");
      }
      const rawTakerFee = specs?.taker_fee_rate;
      if (rawTakerFee != null &&
          (!Number.isFinite(Number(rawTakerFee)) || Number(rawTakerFee) < 0 || Number(rawTakerFee) > 1)) {
        return resultFailure("CONTRACT_SPECS_INCOMPLETE");
      }
      const sizing = calculateManualOrderSizing(
        notionalUsdt, check.executableEntry, Number(specs.contract_size),
        Number(specs.quantity_precision), Number(specs.min_quantity), Number(specs.min_notional_usdt)
      );
      if (!sizing.ok) return resultFailure(sizing.reason);
      const depthExecution = estimateDepthExecution(depth, forecast.side,
        sizing.depthBaseAssetQuantity, validatedAt);
      if (!depthExecution.ok) return resultFailure(depthExecution.reason);
      const entryVwap = depthExecution.averagePrice;
      if (entryVwap < forecast.entryMin || entryVwap > forecast.entryMax) {
        return resultFailure("VWAP_OUTSIDE_ENTRY_ZONE", false, {
          estimatedEntryVwap: entryVwap,
          entryMin: forecast.entryMin,
          entryMax: forecast.entryMax
        });
      }
      const vwapRewardDistance = forecast.side === "LONG"
        ? forecast.takeProfit - entryVwap : entryVwap - forecast.takeProfit;
      const vwapRiskDistance = forecast.side === "LONG"
        ? entryVwap - forecast.stopLoss : forecast.stopLoss - entryVwap;
      if (!(vwapRewardDistance > 0) || !(vwapRiskDistance > 0)) {
        return resultFailure("INVALID_TP_SL_GEOMETRY_AFTER_VWAP", false, {
          estimatedEntryVwap: entryVwap
        });
      }
      result.position = {
        requestedNotionalUsdt: sizing.requestedNotionalUsdt,
        actualNotionalUsdt: sizing.actualNotionalUsdt,
        contractQuantity: sizing.orderQuantity,
        depthBaseAssetQuantity: sizing.depthBaseAssetQuantity,
        estimatedEntryVwap: entryVwap,
        entrySlippagePerUnit: depthExecution.slippagePerUnit,
        grossRewardDistanceAtVwap: vwapRewardDistance,
        grossRiskDistanceAtVwap: vwapRiskDistance,
        grossRewardRiskAtVwap: vwapRewardDistance / vwapRiskDistance,
        worstVisibleEntryPrice: depthExecution.worstFillPrice,
        publicTakerFeeRate: specs.taker_fee_rate == null ? null : Number(specs.taker_fee_rate),
        fundingCoverage: fundingStatus,
        fundingCostPerUnit: null,
        costCoverage: "INCOMPLETE_EXIT_SLIPPAGE_AND_FUNDING",
        decision: "NO_ENTRY"
      };
      result.ok = false;
      result.state = "NO_ENTRY";
      result.reason = "NET_COSTS_NOT_FULLY_COVERED";
    }
    return result;
  } catch (error) {
    return resultFailure("BINGX_VALIDATION_UNAVAILABLE", error?.retryable === true || error?.code === undefined, {
      upstreamCode: error?.code ?? null
    });
  }
}
