// Contract-aware sizing and funding arithmetic for the isolated GOLD paper simulator.
// This module never places orders. Missing exchange metadata fails closed.
const EXPECTED_SYMBOL = "NCCOGOLD2USD-USDT";

export function validatePaperContractMetadata(metadata) {
  if (!metadata || metadata.symbol !== EXPECTED_SYMBOL || Number(metadata.status) !== 1) {
    return { ready: false, reason: "CONTRACT_NOT_VERIFIED" };
  }
  const fields = [
    ["contract_size", value => Number.isFinite(value) && value > 0],
    ["quantity_precision", value => Number.isInteger(value) && value >= 0 && value <= 12],
    ["price_precision", value => Number.isInteger(value) && value >= 0 && value <= 12],
    ["taker_fee_rate", value => Number.isFinite(value) && value >= 0 && value < 1],
    ["min_quantity", value => Number.isFinite(value) && value > 0],
    ["min_notional_usdt", value => Number.isFinite(value) && value > 0],
  ];
  const missing = fields.filter(([key, valid]) => !valid(metadata[key])).map(([key]) => key);
  return missing.length
    ? { ready: false, reason: "EXECUTION_METADATA_INCOMPLETE", missing }
    : { ready: true, symbol: metadata.symbol };
}

export function calculatePaperPositionSizing({ metadata, price, notionalUsdt, leverage }) {
  const validation = validatePaperContractMetadata(metadata);
  if (!validation.ready) return { ready: false, reason: validation.reason, missing: validation.missing || [] };
  if (![price, notionalUsdt, leverage].every(Number.isFinite) ||
      price <= 0 || notionalUsdt <= 0 || leverage < 1 || leverage > 125) {
    return { ready: false, reason: "INVALID_SIZING_INPUT" };
  }
  const scale = 10 ** metadata.quantity_precision;
  const rawQuantity = notionalUsdt / (price * metadata.contract_size);
  const quantity = Math.floor(rawQuantity * scale + 1e-10) / scale;
  if (!Number.isFinite(quantity) || quantity < metadata.min_quantity) {
    return { ready: false, reason: "BELOW_MINIMUM_QUANTITY", rawQuantity };
  }
  const actualNotionalUsdt = quantity * metadata.contract_size * price;
  if (actualNotionalUsdt < metadata.min_notional_usdt) {
    return { ready: false, reason: "BELOW_MINIMUM_NOTIONAL", actualNotionalUsdt };
  }
  return {
    ready: true,
    quantity,
    contractSize: metadata.contract_size,
    actualNotionalUsdt,
    estimatedInitialMarginUsdt: actualNotionalUsdt / leverage,
    leverage,
    takerFeeRate: metadata.taker_fee_rate,
    estimatedOneWayTakerFeeUsdt: actualNotionalUsdt * metadata.taker_fee_rate,
    pricePrecision: metadata.price_precision,
    quantityPrecision: metadata.quantity_precision,
  };
}

// Positive funding rate: LONG pays and SHORT receives. Only explicitly supplied
// settlement events inside the holding interval are counted; no schedule is inferred.
export function calculatePaperFundingCost({ side, notionalUsdt, entryAt, exitAt, events }) {
  if (!["LONG", "SHORT"].includes(side) || !Number.isFinite(notionalUsdt) || notionalUsdt <= 0 ||
      !Number.isFinite(entryAt) || !Number.isFinite(exitAt) || exitAt < entryAt || !Array.isArray(events)) {
    return { ready: false, reason: "INVALID_FUNDING_INPUT" };
  }
  let costUsdt = 0;
  let settlements = 0;
  for (const event of events) {
    if (!event || !Number.isFinite(event.timestamp) || !Number.isFinite(event.rate) ||
        event.rate <= -1 || event.rate >= 1) {
      return { ready: false, reason: "INVALID_FUNDING_EVENT" };
    }
    if (event.timestamp > entryAt && event.timestamp <= exitAt) {
      costUsdt += notionalUsdt * event.rate * (side === "LONG" ? 1 : -1);
      settlements += 1;
    }
  }
  return { ready: true, costUsdt, settlements, source: "EXPLICIT_SETTLEMENT_EVENTS_ONLY" };
}
