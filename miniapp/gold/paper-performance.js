// Local-only performance estimate for GOLD shadow forecasts.
// Enforces the GOLD virtual-ledger rule: at most one active position at a time.
// No exchange account, order API, or live execution is involved.
export const DEFAULT_PERFORMANCE_CONFIG = Object.freeze({
  depositUsdt: 100,
  marginPct: 10,
  leverage: 5,
  feePctPerSide: 0.05,
});

function lifecycleEnd(row) {
  // A TP/SL/other verified resolution releases the slot at its actual close time.
  if (row.status === "RESOLVED" && Number.isFinite(row.resolvedAt) && row.resolvedAt > row.createdAt) {
    return row.resolvedAt;
  }
  if (Number.isFinite(row.expiresAt) && row.expiresAt > row.createdAt) return row.expiresAt;
  if (Number.isFinite(row.resolvedAt) && row.resolvedAt > row.createdAt) return row.resolvedAt;
  const horizon = Number.isFinite(row.horizonMinutes) && row.horizonMinutes > 0
    ? row.horizonMinutes : 5;
  return row.createdAt + horizon * 60_000;
}

// Replays forecast lifecycles in creation order. Forecasts suppressed while a
// virtual position is active remain visible in the source history but never
// affect the virtual balance. A DATA_GAP still occupies its original horizon,
// then releases the single-position slot without creating a scored trade.
export function buildSinglePositionLedger(rows) {
  if (!Array.isArray(rows)) return { selected: [], suppressed: [], lifecycleUnknown: 0 };
  const directional = rows.filter(row => row && ["LONG", "SHORT"].includes(row.side));
  const candidates = directional.filter(row =>
    Number.isFinite(row.createdAt) && row.createdAt >= 0 &&
    ["PENDING", "RESOLVED", "UNRESOLVED"].includes(row.status));
  const lifecycleUnknown = directional.length - candidates.length;
  candidates.sort((a,b) => a.createdAt - b.createdAt ||
    String(a.id || "").localeCompare(String(b.id || "")));
  const selected = [], suppressed = [];
  let activeUntil = -Infinity;
  for (const row of candidates) {
    const end = lifecycleEnd(row);
    if (!Number.isFinite(end) || end <= row.createdAt) {
      suppressed.push({ id: row.id, reason: "INVALID_LIFECYCLE" });
      continue;
    }
    if (row.createdAt < activeUntil) {
      suppressed.push({ id: row.id, reason: "ACTIVE_POSITION" });
      continue;
    }
    selected.push(row);
    activeUntil = end;
  }
  return { selected, suppressed, lifecycleUnknown };
}

export function calculateShadowPerformance(rows, config = DEFAULT_PERFORMANCE_CONFIG) {
  if (!Array.isArray(rows) || !config ||
      ![config.depositUsdt, config.marginPct, config.leverage, config.feePctPerSide].every(Number.isFinite) ||
      config.depositUsdt <= 0 || config.marginPct <= 0 || config.marginPct > 100 ||
      config.leverage < 1 || config.leverage > 500 ||
      config.feePctPerSide < 0 || config.feePctPerSide > 1) {
    return { ready: false, reason: "INVALID_PERFORMANCE_CONFIG" };
  }
  const ledger = buildSinglePositionLedger(rows);
  const selected = ledger.selected;
  const resolved = selected.filter(row => row.status === "RESOLVED" &&
    Number.isFinite(row.referencePrice) && row.referencePrice > 0 &&
    Number.isFinite(row.outcomePrice) && row.outcomePrice > 0);
  const deposit = config.depositUsdt;
  const margin = deposit * config.marginPct / 100;
  const notional = margin * config.leverage;
  const feeRate = config.feePctPerSide / 100;
  const trades = resolved.map(row => {
    const direction = row.side === "LONG" ? 1 : -1;
    const priceReturn = (row.outcomePrice - row.referencePrice) / row.referencePrice * direction;
    const grossPnlUsdt = notional * priceReturn;
    const quantity = notional / row.referencePrice;
    const exitNotional = quantity * row.outcomePrice;
    const entryFeeUsdt = notional * feeRate;
    const exitFeeUsdt = exitNotional * feeRate;
    const feesUsdt = entryFeeUsdt + exitFeeUsdt;
    const netPnlUsdt = grossPnlUsdt - feesUsdt;
    return { id: row.id, side: row.side, reason: row.outcomeReason || "UNKNOWN",
      createdAt: row.createdAt, resolvedAt: row.resolvedAt, referencePrice: row.referencePrice,
      outcomePrice: row.outcomePrice, grossPnlUsdt, feesUsdt, netPnlUsdt,
      returnOnDepositPct: netPnlUsdt / deposit * 100 };
  }).sort((a,b) => (a.resolvedAt || a.createdAt || 0) - (b.resolvedAt || b.createdAt || 0));
  const wins = trades.filter(t => t.netPnlUsdt > 0).length;
  const losses = trades.filter(t => t.netPnlUsdt < 0).length;
  const grossPnlUsdt = trades.reduce((sum,t) => sum + t.grossPnlUsdt, 0);
  const feesUsdt = trades.reduce((sum,t) => sum + t.feesUsdt, 0);
  const netPnlUsdt = grossPnlUsdt - feesUsdt;
  let equity = deposit, peak = deposit, maxDrawdownUsdt = 0;
  for (const trade of trades) {
    equity += trade.netPnlUsdt;
    peak = Math.max(peak,equity);
    maxDrawdownUsdt = Math.max(maxDrawdownUsdt,peak-equity);
  }
  return { ready:true, depositUsdt:deposit, marginPerTradeUsdt:margin, notionalPerTradeUsdt:notional,
    leverage:config.leverage, feePctPerSide:config.feePctPerSide, totalForecasts:rows.length,
    directionalForecasts:rows.filter(r=>r&&["LONG","SHORT"].includes(r.side)).length,
    neutralForecasts:rows.filter(r=>r&&r.side==="NEUTRAL").length,
    selectedForecasts:selected.length,
    suppressedByActive:ledger.suppressed.filter(x=>x.reason==="ACTIVE_POSITION").length,
    lifecycleUnknown:ledger.lifecycleUnknown,
    pendingDirectional:selected.filter(r=>r.status==="PENDING").length,
    dataGaps:selected.filter(r=>r.status==="UNRESOLVED"&&r.outcomeReason==="DATA_GAP").length,
    tradeCount:trades.length,wins,losses,breakeven:trades.length-wins-losses,grossPnlUsdt,feesUsdt,netPnlUsdt,
    returnPct:netPnlUsdt/deposit*100,winRatePct:trades.length?wins/trades.length*100:null,
    maxDrawdownUsdt,trades,assumptions:{singleActivePosition:true,fixedInitialDepositSizing:true,
      noCompounding:true,spreadIncluded:false,slippageIncluded:false,fundingIncluded:false} };
}
