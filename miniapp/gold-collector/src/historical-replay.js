// Deterministic historical replay of the isolated GOLD SCALPER shadow rules.
// Uses only stored one-minute Bid/Ask snapshots; it is not tick-level execution proof.
import { buildForecastCandidate, resolveBarExit, MAX_HOLDING_MS, MAX_QUOTE_AGE_MS } from "./shadow-engine.js";

const SYMBOL = "NCCOGOLD2USD-USDT";
const MODEL_VERSION = "gold-shadow-v1";
const MAX_DECISION_DELAY_MS = 15_000;

function num(value) { return Number(value); }
function latestAt(rows, time) {
  let selected = null;
  for (const row of rows) {
    if (num(row.collected_at) <= time) selected = row;
    else break;
  }
  return selected;
}
export function validateFundingEvents(rows) {
  if (!Array.isArray(rows)) throw new TypeError("fundingEvents must be an array");
  const seen = new Set();
  return rows.map(row => {
    if (!row || typeof row !== "object" || Array.isArray(row) ||
        row.symbol !== SYMBOL ||
        !Number.isSafeInteger(row.funding_time) || row.funding_time <= 0 ||
        typeof row.funding_rate !== "number" || !Number.isFinite(row.funding_rate) ||
        typeof row.mark_price !== "number" || !Number.isFinite(row.mark_price) || row.mark_price <= 0) {
      throw new TypeError("historical funding event is invalid");
    }
    if (seen.has(row.funding_time)) throw new TypeError("duplicate historical funding event timestamp");
    seen.add(row.funding_time);
    return { symbol: SYMBOL, funding_time: row.funding_time,
      funding_rate: row.funding_rate, mark_price: row.mark_price };
  }).sort((a,b) => a.funding_time - b.funding_time);
}

function annotateFundingObservations(trades, fundingEvents, lastDecisionAt) {
  const events = validateFundingEvents(fundingEvents);
  let assigned = 0, boundaryAmbiguous = 0;
  for (const trade of trades) {
    trade.fundingObservations = [];
    if (!Number.isSafeInteger(trade.entryAt)) continue;
    const end = trade.status === "CLOSED" ? trade.closedAt : lastDecisionAt;
    if (!Number.isSafeInteger(end)) continue;
    for (const event of events) {
      if (event.funding_time === trade.entryAt || event.funding_time === end) {
        trade.fundingObservations.push({ ...event, classification: "BOUNDARY_AMBIGUOUS",
          cashflow_status: "NOT_CALCULATED" });
        boundaryAmbiguous++;
      } else if (event.funding_time > trade.entryAt && event.funding_time < end) {
        trade.fundingObservations.push({ ...event, classification: "POSITION_OPEN_AT_EVENT",
          cashflow_status: "NOT_CALCULATED" });
        assigned++;
      }
    }
  }
  return {
    returnedEvents: events.length,
    assignedToOpenPositionIntervals: assigned,
    boundaryAmbiguous,
    cashflowStatus: "BLOCKED_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS",
    note: "Events are matched to replay position intervals only. funding_rate is retained as a historical observation; no LONG/SHORT payer inference or balance adjustment is made."
  };
}


export function validateMarkPriceCandles(rows) {
  if (!Array.isArray(rows)) throw new TypeError("markPriceCandles must be an array");
  const seen = new Set();
  return rows.map(row => {
    const values = [row?.open_time, row?.open, row?.high, row?.low, row?.close, row?.volume, row?.close_time];
    if (!row || typeof row !== "object" || Array.isArray(row) ||
        !values.every(value => typeof value === "number" && Number.isFinite(value)) ||
        !Number.isSafeInteger(row.open_time) || row.open_time <= 0 || row.open_time % 60_000 ||
        row.close_time !== row.open_time + 59_999 ||
        [row.open,row.high,row.low,row.close].some(value => value <= 0) || row.volume < 0 ||
        row.low > Math.min(row.open,row.close) || row.high < Math.max(row.open,row.close)) {
      throw new TypeError("historical Mark Price candle is invalid");
    }
    if (seen.has(row.open_time)) throw new TypeError("duplicate historical Mark Price candle timestamp");
    seen.add(row.open_time);
    return { open_time: row.open_time, close_time: row.close_time, open: row.open,
      high: row.high, low: row.low, close: row.close, volume: row.volume };
  }).sort((a,b) => a.open_time-b.open_time);
}

function annotateMarkPriceObservations(trades, markPriceCandles, lastDecisionAt) {
  const candles = validateMarkPriceCandles(markPriceCandles);
  let matched = 0, partialBoundary = 0, stopTouches = 0, targetTouches = 0;
  for (const trade of trades) {
    trade.markPriceObservations = [];
    if (!Number.isSafeInteger(trade.entryAt)) continue;
    const end = trade.status === "CLOSED" ? trade.closedAt : lastDecisionAt;
    if (!Number.isSafeInteger(end)) continue;
    for (const candle of candles) {
      const candleEnd = candle.close_time + 1;
      if (candleEnd <= trade.entryAt || candle.open_time >= end) continue;
      const complete = candle.open_time >= trade.entryAt && candleEnd <= end;
      const stopTouched = trade.side === "LONG"
        ? candle.low <= trade.stopLoss : candle.high >= trade.stopLoss;
      const targetTouched = trade.side === "LONG"
        ? candle.high >= trade.takeProfit : candle.low <= trade.takeProfit;
      if (complete) matched++;
      else partialBoundary++;
      if (stopTouched) stopTouches++;
      if (targetTouched) targetTouches++;
      trade.markPriceObservations.push({
        open_time: candle.open_time, close_time: candle.close_time,
        open: candle.open, high: candle.high, low: candle.low, close: candle.close,
        intervalClassification: complete ? "FULL_MINUTE_WITHIN_POSITION" : "PARTIAL_POSITION_BOUNDARY",
        markStopLevelTouched: stopTouched, markTargetLevelTouched: targetTouched,
        executionStatus: "REFERENCE_PRICE_ONLY_NOT_AN_EXECUTABLE_FILL_OR_POSITION_EXIT"
      });
    }
  }
  return {
    suppliedCandles: candles.length, fullMinutePositionOverlaps: matched,
    partialBoundaryOverlaps: partialBoundary, markStopLevelTouches: stopTouches,
    markTargetLevelTouches: targetTouches,
    liquidationStatus: "NOT_SIMULATED_MARGIN_TIERS_AND_DUAL_PRICE_TRIGGER_RULES_UNAVAILABLE",
    note: "Mark Price OHLC is recorded as a separate reference series. A Mark Price touch never closes a replay position and is not an executable fill."
  };
}

function closeTrade(trade, quote, now, reason, exitPrice, balance) {
  const direction = trade.side === "LONG" ? 1 : -1;
  const gross = (exitPrice - trade.entryPrice) * trade.quantity * trade.contractSize * direction;
  const entryNotional = trade.entryPrice * trade.quantity * trade.contractSize;
  const exitNotional = exitPrice * trade.quantity * trade.contractSize;
  const fees = (entryNotional + exitNotional) * trade.takerFeeRate;
  const slippage = trade.quantity * trade.contractSize * Math.pow(10, -trade.pricePrecision) * 2;
  const costs = fees + slippage;
  const net = gross - costs;
  return {
    ...trade, status: "CLOSED", closedAt: now, exitPrice, closeReason: reason,
    grossPnlUsdt: gross, feesUsdt: fees, slippageUsdt: slippage,
    costsUsdt: costs, netPnlUsdt: net, balanceAfter: balance + net
  };
}

export function replayShadowHistory({
  m1Candles, m5Candles, quotes, contractSpecsHistory, collectionRuns,
  initialBalanceUsdt = 100, positionNotionalUsdt = 10, fundingEvents = [], markPriceCandles = []
}) {
  if (![m1Candles, m5Candles, quotes, contractSpecsHistory, collectionRuns].every(Array.isArray) ||
      !collectionRuns.length) {
    throw new TypeError("replay inputs must include candles, quotes, contract metadata and collectionRuns");
  }
  if (!Number.isFinite(initialBalanceUsdt) || initialBalanceUsdt <= 0 ||
      !Number.isFinite(positionNotionalUsdt) || positionNotionalUsdt <= 0 ||
      positionNotionalUsdt > initialBalanceUsdt) {
    throw new TypeError("replay account parameters are invalid");
  }
  const m1 = m1Candles.filter(row => row.symbol === SYMBOL).sort((a,b)=>num(a.open_time)-num(b.open_time));
  const m5 = m5Candles.filter(row => row.symbol === SYMBOL).sort((a,b)=>num(a.open_time)-num(b.open_time));
  const quoteRows = quotes.filter(row => row.symbol === SYMBOL)
    .sort((a,b)=>num(a.decision_at ?? a.collected_at)-num(b.decision_at ?? b.collected_at));
  const specsRows = contractSpecsHistory.filter(row => row.symbol === SYMBOL).sort((a,b)=>num(a.collected_at)-num(b.collected_at));
  const runRows = [...collectionRuns].sort((a,b)=>num(a.decision_at)-num(b.decision_at));
  const quoteByRun = new Map(), mappedQuoteTimes = new Set();
  for (const run of runRows) {
    if (!run || typeof run.run_id !== "string" ||
        !["success", "error"].includes(run.status) ||
        !Number.isSafeInteger(num(run.started_at)) ||
        !Number.isSafeInteger(num(run.completed_at)) ||
        !Number.isSafeInteger(num(run.decision_at)) ||
        num(run.completed_at) < num(run.started_at) ||
        num(run.decision_at) < num(run.completed_at) ||
        num(run.decision_at) - num(run.completed_at) > MAX_DECISION_DELAY_MS) {
      throw new TypeError("replay collection run has an invalid decision timestamp");
    }
    const matches = run.status === "success" ? quoteRows.filter(quote =>
      num(quote.collected_at) >= num(run.started_at) &&
      num(quote.collected_at) <= num(run.completed_at)) : [];
    if (run.status === "success" && matches.length !== 1) {
      throw new TypeError("successful replay decision must map to exactly one quote snapshot");
    }
    if (run.status === "error" && quoteRows.some(quote =>
      num(quote.collected_at) >= num(run.started_at) &&
      num(quote.collected_at) <= num(run.completed_at))) {
      throw new TypeError("failed replay decision unexpectedly maps to a quote snapshot");
    }
    if (matches.length) {
      const quoteAt = num(matches[0].collected_at);
      if (matches[0].decision_at != null && num(matches[0].decision_at) !== num(run.decision_at)) {
        throw new TypeError("replay quote decision timestamp does not match its collection run");
      }
      if (mappedQuoteTimes.has(quoteAt)) throw new TypeError("replay quote is mapped to multiple collection runs");
      mappedQuoteTimes.add(quoteAt);
      quoteByRun.set(run.run_id, matches[0]);
    }
  }
  if (mappedQuoteTimes.size !== quoteRows.length) {
    throw new TypeError("replay quote snapshots do not reconcile to collection runs");
  }

  let balance = initialBalanceUsdt, active = null, lastQuote = null, lastSuccessfulDecisionAt = null;
  let maxBalance = balance, realizedMaxDrawdownUsdt = 0;
  let grossWins = 0, grossLosses = 0, netWins = 0, netLosses = 0;
  let staleQuotes = 0, quoteGapsOver90s = 0, candidates = 0, noSetup = 0;
  let observationOnly = 0, notFilled = 0, ambiguousBars = 0, collectionErrors = 0;
  const forecasts = [], trades = [], equity = [{ at: runRows[0]?.decision_at ?? null, balance }];
  const evaluatedM5 = new Set();
  const updateForecastStatus = (id, status, reason = null) => {
    const forecast = forecasts.find(item => item.id === id);
    if (forecast) {
      forecast.status = status;
      if (reason) forecast.reason = reason;
    }
  };

  for (const run of runRows) {
    const now = num(run.decision_at);
    if (!Number.isSafeInteger(now) || now <= 0) continue;
    if (run.status === "error") {
      collectionErrors++;
    } else {
      const currentQuote = quoteByRun.get(run.run_id);
      if (!currentQuote) throw new TypeError("successful replay decision is missing its quote snapshot");
      lastQuote = currentQuote;
      if (lastSuccessfulDecisionAt !== null && now - lastSuccessfulDecisionAt > 90_000) quoteGapsOver90s++;
      lastSuccessfulDecisionAt = now;
    }

    // Pending-entry expiry is a time event and must advance even when collection fails.
    if (active?.status === "PENDING_ENTRY" && now >= active.expiresAt) {
      active.status = "NOT_FILLED";
      active.statusReason = "ENTRY_WINDOW_EXPIRED";
      updateForecastStatus(active.id, "NOT_FILLED", "ENTRY_WINDOW_EXPIRED");
      notFilled++;
      trades.push(active);
      active = null;
    }
    if (!lastQuote) continue;

    // On a failed collection run the live engine sees the last stored quote.
    // Reuse it only while it remains fresh at this run's actual decision time.
    const quote = lastQuote;
    if (!Number.isFinite(num(quote.observed_at)) ||
        !Number.isFinite(num(quote.bid)) || !Number.isFinite(num(quote.ask))) continue;
    const quoteFresh = num(quote.observed_at) <= now &&
      num(quote.collected_at) <= now &&
      now - num(quote.observed_at) <= MAX_QUOTE_AGE_MS &&
      now - num(quote.collected_at) <= MAX_QUOTE_AGE_MS;
    if (!quoteFresh || num(quote.bid) <= 0 || num(quote.ask) <= num(quote.bid)) {
      staleQuotes++;
      continue;
    }

    if (active?.status === "PENDING_ENTRY") {
      const entryPrice = active.side === "LONG" ? num(quote.ask) : num(quote.bid);
      if (entryPrice >= active.entryMin && entryPrice <= active.entryMax) {
        const scale = 10 ** active.quantityPrecision;
        const raw = positionNotionalUsdt / (entryPrice * active.contractSize);
        const quantity = Math.floor(raw * scale + 1e-10) / scale;
        if (quantity < active.minQuantity ||
            quantity * entryPrice * active.contractSize < active.minNotionalUsdt) {
          active.status = "NOT_FILLED";
          active.statusReason = "CONTRACT_MINIMUM_REJECTION";
          updateForecastStatus(active.id, "NOT_FILLED", "CONTRACT_MINIMUM_REJECTION");
          notFilled++;
          trades.push(active);
          active = null;
        } else {
          active.status = "OPEN";
          active.entryPrice = entryPrice;
          active.entryAt = now;
          active.quantity = quantity;
          active.timeoutAt = now + MAX_HOLDING_MS;
          active.entryExecutionSide = active.side === "LONG" ? "ASK" : "BID";
          updateForecastStatus(active.id, "OPEN");
        }
      }
    } else if (active?.status === "OPEN") {
      let exitPrice = active.side === "LONG" ? num(quote.bid) : num(quote.ask);
      let reason = null, exitSource = "QUOTE_SNAPSHOT";
      const lastClosedBar = [...m1].reverse().find(bar =>
        num(bar.open_time) >= active.entryAt &&
        num(bar.open_time) + 60_000 <= now &&
        num(bar.collected_at) <= now);
      if (lastClosedBar) {
        const bothTouched = active.side === "LONG"
          ? num(lastClosedBar.low) <= active.stopLoss && num(lastClosedBar.high) >= active.takeProfit
          : num(lastClosedBar.high) >= active.stopLoss && num(lastClosedBar.low) <= active.takeProfit;
        if (bothTouched) {
          const conservative = resolveBarExit(active.side, active.entryPrice,
            active.takeProfit, active.stopLoss, lastClosedBar);
          if (conservative?.reason === "SL") {
            reason = "SL_AMBIGUOUS_BAR";
            const executableQuote = active.side === "LONG" ? num(quote.bid) : num(quote.ask);
            exitPrice = active.side === "LONG"
              ? Math.min(active.stopLoss, executableQuote)
              : Math.max(active.stopLoss, executableQuote);
            exitSource = "M1_BAR_SL_FIRST_CONSERVATIVE_QUOTE_BOUND";
            ambiguousBars++;
          }
        }
      }
      if (!reason) {
        if (active.side === "LONG") {
          if (exitPrice <= active.stopLoss) reason = "SL";
          else if (exitPrice >= active.takeProfit) reason = "TP";
        } else {
          if (exitPrice >= active.stopLoss) reason = "SL";
          else if (exitPrice <= active.takeProfit) reason = "TP";
        }
      }
      if (!reason && now >= active.timeoutAt) reason = "TIME_EXIT";
      if (reason) {
        const closed = closeTrade(active, quote, now, reason, exitPrice, balance);
        closed.exitSource = exitSource;
        closed.exitExecutionSide = active.side === "LONG" ? "BID" : "ASK";
        balance = closed.balanceAfter;
        if (closed.grossPnlUsdt > 0) grossWins += closed.grossPnlUsdt;
        else if (closed.grossPnlUsdt < 0) grossLosses += Math.abs(closed.grossPnlUsdt);
        if (closed.netPnlUsdt > 0) netWins += closed.netPnlUsdt;
        else if (closed.netPnlUsdt < 0) netLosses += Math.abs(closed.netPnlUsdt);
        maxBalance = Math.max(maxBalance, balance);
        realizedMaxDrawdownUsdt = Math.max(realizedMaxDrawdownUsdt, maxBalance - balance);
        trades.push(closed);
        updateForecastStatus(active.id, "CLOSED", reason);
        equity.push({ at: now, balance });
        active = null;
      }
    }

    if (now % 300_000 >= 60_000) continue;
    const closedM5 = m5.filter(c =>
      num(c.open_time) + 300_000 <= now && num(c.collected_at) <= now);
    const latestM5 = closedM5.at(-1);
    if (!latestM5 || evaluatedM5.has(num(latestM5.open_time))) continue;
    evaluatedM5.add(num(latestM5.open_time));
    const closedM1 = m1.filter(c =>
      num(c.open_time) + 60_000 <= now && num(c.collected_at) <= now);
    const specs = latestAt(specsRows, now);
    const lastM1 = closedM1.at(-1), lastM5 = closedM5.at(-1);
    const m1Age = lastM1 ? now - (num(lastM1.open_time) + 60_000) : Infinity;
    const m5Age = lastM5 ? now - (num(lastM5.open_time) + 300_000) : Infinity;
    const candleStale = !lastM1 || !lastM5 ||
      m1Age < -5000 || m5Age < -5000 ||
      m1Age > 120_000 || m5Age > 360_000;
    const candidate = candleStale
      ? { tradeAllowed: false, reason: "STALE_CANDLES" }
      : buildForecastCandidate({
          m1: closedM1.slice(-30), m5: closedM5.slice(-26),
          quote, specs, now
        });
    if (!candidate.tradeAllowed) {
      noSetup++;
      forecasts.push({
        sourceM5OpenTime: num(latestM5.open_time),
        createdAt: now, status: "NO_TRADE", reason: candidate.reason
      });
      continue;
    }
    candidates++;
    const forecast = {
      id: MODEL_VERSION + ":" + num(latestM5.open_time),
      sourceM5OpenTime: num(latestM5.open_time),
      createdAt: now, expiresAt: now + 90_000,
      side: candidate.side, score: candidate.score,
      entryMin: candidate.entryMin, entryMax: candidate.entryMax,
      takeProfit: candidate.takeProfit, stopLoss: candidate.stopLoss,
      modelVersion: MODEL_VERSION
    };
    if (active) {
      forecast.status = "OBSERVATION_ONLY";
      observationOnly++;
      forecasts.push(forecast);
      continue;
    }
    if (!specs || specs.taker_fee_rate == null) {
      forecast.status = "NO_TRADE";
      forecast.reason = "CONTRACT_SPECS_UNAVAILABLE";
      noSetup++;
      forecasts.push(forecast);
      continue;
    }
    if (balance < positionNotionalUsdt) {
      forecast.status = "NO_TRADE";
      forecast.reason = "INSUFFICIENT_PAPER_BALANCE";
      noSetup++;
      forecasts.push(forecast);
      continue;
    }
    forecast.status = "PENDING_ENTRY";
    forecasts.push(forecast);
    active = {
      ...forecast, status: "PENDING_ENTRY",
      contractSize: num(specs.contract_size),
      quantityPrecision: num(specs.quantity_precision),
      pricePrecision: num(specs.price_precision),
      takerFeeRate: num(specs.taker_fee_rate),
      minQuantity: num(specs.min_quantity),
      minNotionalUsdt: num(specs.min_notional_usdt)
    };
  }

  if (active) trades.push({ ...active, statusAtEnd: active.status });
  const fundingResearch = annotateFundingObservations(trades, fundingEvents, runRows.at(-1)?.decision_at ?? null);
  const markPriceResearch = annotateMarkPriceObservations(trades, markPriceCandles, runRows.at(-1)?.decision_at ?? null);
  const closed = trades.filter(t => t.status === "CLOSED");
  const wins = closed.filter(t => t.netPnlUsdt > 0).length;
  const losses = closed.filter(t => t.netPnlUsdt < 0).length;
  return {
    modelVersion: MODEL_VERSION,
    symbol: SYMBOL,
    dataRange: {
      firstDecisionAt: runRows[0]?.decision_at ?? null,
      lastDecisionAt: runRows.at(-1)?.decision_at ?? null,
      quoteCount: quoteRows.length,
      collectionRunCount: runRows.length,
      m1Count: m1.length,
      m5Count: m5.length
    },
    counts: {
      evaluatedCycles: evaluatedM5.size, forecasts: forecasts.length,
      candidates, noSetup, observationOnly, notFilled,
      collectionErrors,
      filledTrades: trades.filter(t => ["OPEN","CLOSED"].includes(t.status)).length,
      closedTrades: closed.length, wins, losses,
      openAtEnd: trades.filter(t => t.status === "OPEN" || t.status === "PENDING_ENTRY").length,
      pendingEntriesAtEnd: trades.filter(t => t.statusAtEnd === "PENDING_ENTRY").length,
      openPositionsAtEnd: trades.filter(t => t.statusAtEnd === "OPEN").length,
      unresolvedTradesAtEnd: trades.filter(t => t.statusAtEnd === "OPEN" || t.statusAtEnd === "PENDING_ENTRY").length,
      staleQuotes, quoteGapsOver90s, ambiguousBars
    },
    performance: {
      initialBalanceUsdt,
      finalBalanceUsdt: balance,
      balanceBasis: "realized_closed_trades_only",
      unrealizedPnlAtWindowEndUsdt: null,
      netPnlUsdt: balance - initialBalanceUsdt,
      winRatePct: closed.length ? wins / closed.length * 100 : null,
      profitFactor: grossLosses > 0 ? grossWins / grossLosses : null,
      netProfitFactor: netLosses > 0 ? netWins / netLosses : null,
      realizedMaxDrawdownUsdt,
      averageNetPnlPerClosedTrade: closed.length
        ? closed.reduce((sum,t)=>sum+t.netPnlUsdt,0)/closed.length : null
    },
    forecasts, trades, equity, fundingResearch, markPriceResearch,
    limitations: [
      "Uses one-minute quote snapshots; cannot reconstruct tick-level fills or intraminute spread/queue changes.",
      "Each replay decision uses the recorded collection_runs.decision_at timestamp, after the source batch is committed and immediately before the live shadow engine is invoked.",
      "Failed collection runs advance time and pending-entry expiry; the last stored quote is reused only while fresh at the decision timestamp.",
      "A trade is filled only when a stored executable Ask/Bid snapshot enters its forecast entry zone.",
      "If a single closed M1 bar spans both TP and SL, replay resolves SL-first and uses the worse of the stop level and the first stored executable quote after the bar; the intrabar fill remains unknowable.",
      "SL/TP exits are observed only at stored quote snapshots; gaps can hide the actual trigger path.",
      "Contract fees and sizing use timestamped public contract metadata; no private account or order data is used.",
      "Historical funding events are matched to open-position intervals for research visibility only; direction-specific GOLD funding cashflows are not calculated or applied to balance.",
      "Historical Mark Price M1 candles are annotated separately against open-position intervals; Mark Price level touches do not trigger fills, exits or liquidation accounting.",
      "Open positions and pending entries at the window end are right-censored: realized balance and closed-trade metrics exclude them; unrealized PnL is not estimated.",
      "This replay is research evidence only and does not establish profitability."
    ]
  };
}
