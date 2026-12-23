// Deterministic historical replay of the isolated GOLD SCALPER shadow rules.
// Uses only stored one-minute Bid/Ask snapshots; it is not tick-level execution proof.
import { buildForecastCandidate, resolveBarExit, MAX_HOLDING_MS, MAX_QUOTE_AGE_MS } from "./shadow-engine.js";

const SYMBOL = "NCCOGOLD2USD-USDT";
const MODEL_VERSION = "gold-shadow-v1";

function num(value) { return Number(value); }
function latestAt(rows, time) {
  let selected = null;
  for (const row of rows) {
    if (num(row.collected_at) <= time) selected = row;
    else break;
  }
  return selected;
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
  m1Candles, m5Candles, quotes, contractSpecsHistory,
  initialBalanceUsdt = 100, positionNotionalUsdt = 10
}) {
  if (![m1Candles, m5Candles, quotes, contractSpecsHistory].every(Array.isArray)) {
    throw new TypeError("replay inputs must be arrays");
  }
  if (!Number.isFinite(initialBalanceUsdt) || initialBalanceUsdt <= 0 ||
      !Number.isFinite(positionNotionalUsdt) || positionNotionalUsdt <= 0 ||
      positionNotionalUsdt > initialBalanceUsdt) {
    throw new TypeError("replay account parameters are invalid");
  }
  const m1 = m1Candles.filter(row => row.symbol === SYMBOL).sort((a,b)=>num(a.open_time)-num(b.open_time));
  const m5 = m5Candles.filter(row => row.symbol === SYMBOL).sort((a,b)=>num(a.open_time)-num(b.open_time));
  const quoteRows = quotes.filter(row => row.symbol === SYMBOL).sort((a,b)=>num(a.collected_at)-num(b.collected_at));
  const specsRows = contractSpecsHistory.filter(row => row.symbol === SYMBOL).sort((a,b)=>num(a.collected_at)-num(b.collected_at));
  let balance = initialBalanceUsdt, active = null, lastQuoteAt = null;
  let maxBalance = balance, realizedMaxDrawdownUsdt = 0;
  let grossWins = 0, grossLosses = 0, netWins = 0, netLosses = 0;
  let staleQuotes = 0, quoteGapsOver90s = 0, candidates = 0, noSetup = 0, observationOnly = 0, notFilled = 0, ambiguousBars = 0;
  const forecasts = [], trades = [], equity = [{ at: quoteRows[0]?.collected_at ?? null, balance }];
  const evaluatedM5 = new Set();
  const updateForecastStatus = (id, status, reason = null) => {
    const forecast = forecasts.find(item => item.id === id);
    if (forecast) {
      forecast.status = status;
      if (reason) forecast.reason = reason;
    }
  };

  for (const quote of quoteRows) {
    const now = num(quote.collected_at);
    if (!Number.isFinite(now) || !Number.isFinite(num(quote.observed_at)) ||
        !Number.isFinite(num(quote.bid)) || !Number.isFinite(num(quote.ask))) continue;
    if (lastQuoteAt !== null && now - lastQuoteAt > 90_000) quoteGapsOver90s++;
    lastQuoteAt = now;

    if (active?.status === "PENDING_ENTRY" && now >= active.expiresAt) {
      active.status = "NOT_FILLED";
      active.statusReason = "ENTRY_WINDOW_EXPIRED";
      updateForecastStatus(active.id, "NOT_FILLED", "ENTRY_WINDOW_EXPIRED");
      notFilled++;
      trades.push(active);
      active = null;
    }

    // Never use locked/crossed/zero-price or future-observed snapshots for
    // either entry or exit decisions. A malformed quote must not close a trade.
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
            // Use the worse of the stop level and the first stored executable
            // quote after the bar. The intrabar fill is unknowable from snapshots.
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
    // A candle is usable only after both its interval has closed and the
    // collector had actually persisted it. Filtering by close time alone
    // introduces look-ahead when historical rows arrive late.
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
  const closed = trades.filter(t => t.status === "CLOSED");
  const wins = closed.filter(t => t.netPnlUsdt > 0).length;
  const losses = closed.filter(t => t.netPnlUsdt < 0).length;
  return {
    modelVersion: MODEL_VERSION,
    symbol: SYMBOL,
    dataRange: {
      firstQuoteAt: quoteRows[0]?.collected_at ?? null,
      lastQuoteAt: quoteRows.at(-1)?.collected_at ?? null,
      quoteCount: quoteRows.length,
      m1Count: m1.length,
      m5Count: m5.length
    },
    counts: {
      evaluatedCycles: evaluatedM5.size, forecasts: forecasts.length,
      candidates, noSetup, observationOnly, notFilled,
      filledTrades: trades.filter(t => ["OPEN","CLOSED"].includes(t.status)).length,
      closedTrades: closed.length, wins, losses,
      openAtEnd: trades.filter(t => t.status === "OPEN" || t.status === "PENDING_ENTRY").length,
      pendingEntriesAtEnd: trades.filter(t => t.statusAtEnd === "PENDING_ENTRY").length,
      openPositionsAtEnd: trades.filter(t => t.statusAtEnd === "OPEN").length,
      unresolvedTradesAtEnd: trades.filter(t => t.statusAtEnd === "OPEN" || t.statusAtEnd === "PENDING_ENTRY").length,
      staleQuotes, quoteGapsOver90s, ambiguousBars
    },
    performance: {
      initialBalanceUsdt: initialBalanceUsdt,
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
    forecasts, trades, equity,
    limitations: [
      "Uses one-minute quote snapshots; cannot reconstruct tick-level fills or intraminute spread/queue changes.",
      "A trade is filled only when a stored executable Ask/Bid snapshot enters its forecast entry zone.",
      "If a single closed M1 bar spans both TP and SL, replay resolves SL-first and uses the worse of the stop level and the first stored executable quote after the bar; the intrabar fill remains unknowable.",
      "SL/TP exits are observed only at stored quote snapshots; gaps can hide the actual trigger path.",
      "Contract fees and sizing use timestamped public contract metadata; no private account or order data is used.",
      "Open positions and pending entries at the window end are right-censored: realized balance and closed-trade metrics exclude them; unrealized PnL is not estimated.",
      "This replay is research evidence only and does not establish profitability."
    ]
  };
}
