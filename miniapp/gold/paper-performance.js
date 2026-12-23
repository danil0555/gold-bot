// Simple local-only performance estimate for resolved GOLD shadow forecasts.
// No exchange account, order API, or live execution is involved.
export const DEFAULT_PERFORMANCE_CONFIG = Object.freeze({
  depositUsdt: 100,
  marginPct: 10,
  leverage: 5,
  feePctPerSide: 0.003,
});

export function calculateShadowPerformance(rows, config = DEFAULT_PERFORMANCE_CONFIG) {
  if (!Array.isArray(rows) || !config ||
      ![config.depositUsdt, config.marginPct, config.leverage, config.feePctPerSide].every(Number.isFinite) ||
      config.depositUsdt <= 0 || config.marginPct <= 0 || config.marginPct > 100 ||
      config.leverage < 1 || config.leverage > 500 ||
      config.feePctPerSide < 0 || config.feePctPerSide > 1) {
    return { ready: false, reason: "INVALID_PERFORMANCE_CONFIG" };
  }
  const resolved = rows.filter(row => row && row.status === "RESOLVED" &&
    ["LONG", "SHORT"].includes(row.side) && Number.isFinite(row.referencePrice) &&
    row.referencePrice > 0 && Number.isFinite(row.outcomePrice) && row.outcomePrice > 0);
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
    return {
      id: row.id,
      side: row.side,
      reason: row.outcomeReason || "UNKNOWN",
      createdAt: row.createdAt,
      resolvedAt: row.resolvedAt,
      referencePrice: row.referencePrice,
      outcomePrice: row.outcomePrice,
      grossPnlUsdt,
      feesUsdt,
      netPnlUsdt,
      returnOnDepositPct: netPnlUsdt / deposit * 100,
    };
  }).sort((a,b) => (a.resolvedAt || a.createdAt || 0) - (b.resolvedAt || b.createdAt || 0));
  const wins = trades.filter(t => t.netPnlUsdt > 0).length;
  const losses = trades.filter(t => t.netPnlUsdt < 0).length;
  const grossPnlUsdt = trades.reduce((sum,t) => sum + t.grossPnlUsdt, 0);
  const feesUsdt = trades.reduce((sum,t) => sum + t.feesUsdt, 0);
  const netPnlUsdt = grossPnlUsdt - feesUsdt;
  let equity = deposit, peak = deposit, maxDrawdownUsdt = 0;
  for (const trade of trades) {
    equity += trade.netPnlUsdt;
    peak = Math.max(peak, equity);
    maxDrawdownUsdt = Math.max(maxDrawdownUsdt, peak - equity);
  }
  return {
    ready: true,
    depositUsdt: deposit,
    marginPerTradeUsdt: margin,
    notionalPerTradeUsdt: notional,
    leverage: config.leverage,
    feePctPerSide: config.feePctPerSide,
    totalForecasts: rows.length,
    directionalForecasts: rows.filter(r => r && ["LONG", "SHORT"].includes(r.side)).length,
    neutralForecasts: rows.filter(r => r && r.side === "NEUTRAL").length,
    pendingDirectional: rows.filter(r => r && r.status === "PENDING" && ["LONG", "SHORT"].includes(r.side)).length,
    dataGaps: rows.filter(r => r && r.status === "UNRESOLVED" && r.outcomeReason === "DATA_GAP").length,
    tradeCount: trades.length,
    wins,
    losses,
    breakeven: trades.length - wins - losses,
    grossPnlUsdt,
    feesUsdt,
    netPnlUsdt,
    returnPct: netPnlUsdt / deposit * 100,
    winRatePct: trades.length ? wins / trades.length * 100 : null,
    maxDrawdownUsdt,
    trades,
    assumptions: { fixedInitialDepositSizing: true, noCompounding: true, spreadIncluded: false, slippageIncluded: false, fundingIncluded: false },
  };
}
