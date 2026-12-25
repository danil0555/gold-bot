import assert from "node:assert/strict";
import { validateForecastForDelivery } from "./src/execution-freshness.js";

const now = Date.now();
const forecast = {
  forecast_id: "gold-" + now,
  status: "SIGNAL",
  created_at: now - 1_000,
  expires_at: now + 30_000,
  side: "LONG",
  entry_min: 99,
  entry_max: 101,
  take_profit: 104,
  stop_loss: 97
};

function makeDb(specs = {
  price_precision: 2, contract_size: 0.0001, quantity_precision: 0,
  min_quantity: 0.0006, min_notional_usdt: 2, taker_fee_rate: 0.0005,
  collected_at: now - 1_000
}) {
  return {
    prepare() {
      return {
        bind() {
          return { first: async () => specs };
        }
      };
    }
  };
}

function makeFetcher(options = {}) {
  const calls = [];
  const fetcher = async url => {
    calls.push(String(url));
    let payload;
    if (String(url).includes("tradingSchedule")) {
      payload = { code: 0, data: [{ symbol: "NCCOGOLD2USD-USDT", marketStatus: options.marketStatus ?? "open", sessions: [{ type: options.sessionType ?? "REGULAR", startTime: Date.now() - 60_000, endTime: Date.now() + 60_000 }] }] };
    } else if (String(url).includes("/server/time")) {
      payload = { code: 0, data: { serverTime: Date.now() } };
    } else if (String(url).includes("premiumIndex")) {
      payload = { code: 0, data: {
        symbol: "NCCOGOLD2USD-USDT", markPrice: "100.00", indexPrice: "100.00",
        lastFundingRate: options.fundingRate ?? "0.00005",
        nextFundingTime: Date.now() + (options.fundingInMs ?? 60 * 60_000),
        fundingIntervalHours: 4, updateTime: Date.now() - (options.fundingAgeMs ?? 100)
      } };
    } else if (String(url).includes("bookTicker")) {
      const time = Date.now() - (options.quoteEventAgeMs ?? 100);
      payload = { code: 0, data: { book_ticker: {
        symbol: "NCCOGOLD2USD-USDT", bid_price: 100, ask_price: 100.01,
        bid_qty: 10, ask_qty: 10, time
      } } };
    } else if (String(url).includes("/depth")) {
      const time = Date.now() - (options.depthEventAgeMs ?? 100);
      payload = { code: 0, data: {
        T: time,
        bids: [[100, options.depthQty ?? 10], [99.99, 10]],
        asks: [[options.depthAsk ?? 100.01, options.depthQty ?? 10], [options.depthSecondAsk ?? 100.02, options.depthSecondQty ?? 10]]
      } };
    } else {
      throw new Error("unexpected_url:" + url);
    }
    return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetcher, calls };
}

const normal = makeFetcher();
const valid = await validateForecastForDelivery(makeDb(), forecast, now, normal.fetcher);
assert.equal(valid.ok, true);
assert.equal(valid.state, "PRE_SEND_ENTRY_SNAPSHOT_VALIDATED");
assert.equal(valid.executableEntry, 100.01);
assert.ok(valid.quoteAgeMs <= 2_000);
assert.ok(valid.depthAgeMs <= 2_000);
assert.equal(valid.marketStatus, "open");
assert.equal(normal.calls.length, 5);
assert.equal(valid.funding.fundingStatus, "NO_SETTLEMENT_WITHIN_SIGNAL_HORIZON_PLUS_BUFFER");
assert.equal(valid.funding.sidePaymentDirection, "LONG_PAYS_SHORT");

const expired = await validateForecastForDelivery(makeDb(), {
  ...forecast, expires_at: now - 1
}, now, normal.fetcher);
assert.equal(expired.reason, "FORECAST_EXPIRED");

const futureFundingFetcher = makeFetcher({ fundingAgeMs: -5_000 });
const futureFunding = await validateForecastForDelivery(
  makeDb(), forecast, now, futureFundingFetcher.fetcher
);
assert.equal(futureFunding.reason, "FUNDING_DATA_STALE",
  "funding timestamps materially ahead of the measured clock window must fail closed");

const closedFetcher = makeFetcher({ marketStatus: "close" });
const closed = await validateForecastForDelivery(makeDb(), forecast, now, closedFetcher.fetcher);
assert.equal(closed.reason, "GOLD_MARKET_NOT_OPEN");
assert.equal(closedFetcher.calls.length, 2, "do not request an entry quote while market is closed");

const breakFetcher = makeFetcher({ sessionType: "BREAK" });
const breakSession = await validateForecastForDelivery(makeDb(), forecast, now, breakFetcher.fetcher);
assert.equal(breakSession.reason, "GOLD_MARKET_NOT_OPEN");

const staleQuoteFetcher = makeFetcher({ quoteEventAgeMs: 5_000 });
const staleQuote = await validateForecastForDelivery(makeDb(), forecast, now, staleQuoteFetcher.fetcher);
assert.equal(staleQuote.reason, "QUOTE_EVENT_STALE");

const staleDepthFetcher = makeFetcher({ depthEventAgeMs: 5_000 });
const staleDepth = await validateForecastForDelivery(makeDb(), forecast, now, staleDepthFetcher.fetcher);
assert.equal(staleDepth.reason, "DEPTH_EVENT_STALE");

const mismatchFetcher = makeFetcher({ depthAsk: 100.02 });
const mismatch = await validateForecastForDelivery(makeDb(), forecast, now, mismatchFetcher.fetcher);
assert.equal(mismatch.reason, "DEPTH_QUOTE_MISMATCH");

const limitedFetcher = async () => new Response(JSON.stringify({ code: 100410, msg: "rate limited" }), {
  status: 200, headers: { "Content-Type": "application/json" }
});
const limited = await validateForecastForDelivery(makeDb(), forecast, now, limitedFetcher);
assert.equal(limited.reason, "BINGX_VALIDATION_UNAVAILABLE");
assert.equal(limited.retryable, true);

const staleSpecs = await validateForecastForDelivery(makeDb({
  price_precision: 2, collected_at: now - 25 * 60 * 60 * 1000
}), forecast, now, normal.fetcher);
assert.equal(staleSpecs.reason, "CONTRACT_SPECS_STALE");

console.log("Execution freshness tests passed.");


const invalidNotionalFetcher = makeFetcher();
const invalidNotional = await validateForecastForDelivery(
  makeDb(), forecast, now, invalidNotionalFetcher.fetcher, 1
);
assert.equal(invalidNotional.reason, "INVALID_POSITION_NOTIONAL");
assert.equal(invalidNotionalFetcher.calls.length, 0, "reject invalid notional before any upstream requests");

const sizedFetcher = makeFetcher();
const sized = await validateForecastForDelivery(
  makeDb(), forecast, now, sizedFetcher.fetcher, 100
);
assert.equal(sized.ok, false, "sizing must never authorize an entry");
assert.equal(sized.state, "NO_ENTRY");
assert.equal(sized.reason, "NET_COSTS_NOT_FULLY_COVERED");
assert.equal(sized.position.publicTakerFeeRate, 0.0005);
assert.ok(sized.position.contractQuantity > 0);
assert.ok(sized.position.depthBaseAssetQuantity > 0);
assert.ok(sized.position.estimatedEntryVwap >= 100.01);
assert.ok(sized.position.grossRewardDistanceAtVwap > 0);
assert.ok(sized.position.grossRiskDistanceAtVwap > 0);
assert.ok(sized.position.grossRewardRiskAtVwap > 0);
assert.equal(sized.position.decision, "NO_ENTRY");

const missingFeeFetcher = makeFetcher();
const missingFee = await validateForecastForDelivery(
  makeDb({ price_precision: 2, contract_size: 0.0001, quantity_precision: 0,
    min_quantity: 0.0006, min_notional_usdt: 2, taker_fee_rate: null,
    collected_at: now - 1_000 }),
  forecast, now, missingFeeFetcher.fetcher, 100
);
assert.equal(missingFee.reason, "NET_COSTS_NOT_FULLY_COVERED");
assert.equal(missingFee.position.publicTakerFeeRate, null,
  "a missing public fee must not be misreported as a zero fee");

const incompleteSpecsFetcher = makeFetcher();
const incompleteSpecs = await validateForecastForDelivery(
  makeDb({ price_precision: 2, contract_size: null, quantity_precision: 0,
    min_quantity: 0.0006, min_notional_usdt: 2, taker_fee_rate: 0.0005,
    collected_at: now - 1_000 }),
  forecast, now, incompleteSpecsFetcher.fetcher, 100
);
assert.equal(incompleteSpecs.reason, "CONTRACT_SPECS_INCOMPLETE");

const incompletePrecisionFetcher = makeFetcher();
const incompletePrecision = await validateForecastForDelivery(
  makeDb({ price_precision: null, contract_size: 0.0001, quantity_precision: 0,
    min_quantity: 0.0006, min_notional_usdt: 2, taker_fee_rate: 0.0005,
    collected_at: now - 1_000 }),
  forecast, now, incompletePrecisionFetcher.fetcher, 100
);
assert.equal(incompletePrecision.reason, "CONTRACT_SPECS_INCOMPLETE");

const shallowFetcher = makeFetcher({ depthQty: 0.00001, depthSecondQty: 0.00001 });
const shallow = await validateForecastForDelivery(
  makeDb(), forecast, now, shallowFetcher.fetcher, 100
);
assert.equal(shallow.reason, "INSUFFICIENT_BOOK_DEPTH");

console.log("Execution freshness sizing regressions passed.");


const fundingSoonFetcher = makeFetcher({ fundingInMs: 2 * 60_000 });
const fundingSoon = await validateForecastForDelivery(
  makeDb(), forecast, now, fundingSoonFetcher.fetcher, 100
);
assert.equal(fundingSoon.ok, false);
assert.equal(fundingSoon.reason, "FUNDING_SETTLEMENT_WITHIN_HOLD_WINDOW");
assert.equal(fundingSoon.state, "NO_ENTRY");

const staleFundingFetcher = makeFetcher({ fundingAgeMs: 120_000 });
const staleFunding = await validateForecastForDelivery(
  makeDb(), forecast, now, staleFundingFetcher.fetcher, 100
);
assert.equal(staleFunding.reason, "FUNDING_DATA_STALE");

const shortFundingFetcher = makeFetcher({ fundingRate: "-0.0001" });
const shortFunding = await validateForecastForDelivery(
  makeDb(), { ...forecast, side: "SHORT", take_profit: 96, stop_loss: 103 }, now, shortFundingFetcher.fetcher
);
assert.equal(shortFunding.funding.sidePaymentDirection, "SHORT_PAYS_LONG");

console.log("Funding freshness and settlement-window regressions passed.");


const fundingSoonAlertFetcher = makeFetcher({ fundingInMs: 2 * 60_000 });
const fundingSoonAlert = await validateForecastForDelivery(
  makeDb(), forecast, now, fundingSoonAlertFetcher.fetcher
);
assert.equal(fundingSoonAlert.reason, "FUNDING_SETTLEMENT_WITHIN_HOLD_WINDOW",
  "pre-send alerts must also be suppressed when settlement can occur in the defined hold window");
assert.equal(fundingSoonAlert.state, "NO_ENTRY");


const slippedOutsideBandFetcher = makeFetcher({
  depthQty: 0.1, depthSecondQty: 10, depthSecondAsk: 102
});
const slippedOutsideBand = await validateForecastForDelivery(
  makeDb(), forecast, now, slippedOutsideBandFetcher.fetcher, 100
);
assert.equal(slippedOutsideBand.reason, "VWAP_OUTSIDE_ENTRY_ZONE",
  "top-of-book inside the band must not mask a depth VWAP outside the approved entry band");
