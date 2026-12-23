// Deterministic, offline replay for GOLD SCALPER using recorded M1 candles and
// sampled public Bid/Ask snapshots. Snapshot fills are explicitly proxies, not ticks.
import {
  buildPaperForecast,
  isFreshPaperQuote,
  findPaperBarrierTrigger,
  conservativePaperExitPrice,
  calculatePaperCloseAccounting,
  PAPER_POSITION_NOTIONAL_USDT,
  MAX_QUOTE_RECEIPT_AGE_MS
} from "./src/paper-cycle.js";

const SYMBOL = "NCCOGOLD2USD-USDT";
const MINUTE = 60_000;
const FIVE_MINUTES = 300_000;
const MAX_M1_ROWS = 12_000;
const MAX_M5_ROWS = 2_500;
const MAX_QUOTES = 12_000;
const MAX_INPUT_BYTES = 32 * 1024 * 1024;

function finite(value) { return Number.isFinite(Number(value)); }
function assert(condition, message) { if (!condition) throw new TypeError(message); }

export function validateReplayFixture(input) {
  assert(input && input.schemaVersion === 1, "schemaVersion must equal 1");
  assert(input.symbol === SYMBOL, "unsupported replay symbol");
  assert(Array.isArray(input.candlesM1) && input.candlesM1.length >= 55 &&
    input.candlesM1.length <= MAX_M1_ROWS, "M1 rows must be between 55 and " + MAX_M1_ROWS);
  assert(Array.isArray(input.candlesM5) && input.candlesM5.length >= 2 &&
    input.candlesM5.length <= MAX_M5_ROWS, "M5 rows must be between 2 and " + MAX_M5_ROWS);
  assert(Array.isArray(input.quotes) && input.quotes.length > 0 &&
    input.quotes.length <= MAX_QUOTES, "quote rows must be between 1 and " + MAX_QUOTES);
  const specs = input.contractSpecs;
  const requiredSpecKeys = ["contract_size","quantity_precision","price_precision","min_quantity","min_notional_usdt","taker_fee_rate","collected_at"];
  assert(specs && requiredSpecKeys.every(k => specs[k] != null && finite(specs[k])),
    "complete non-null contract specs, including taker_fee_rate, are required");
  assert(Number(specs.contract_size) > 0 && Number(specs.min_quantity) > 0 && Number(specs.min_notional_usdt) > 0, "contract limits must be positive");
  assert(Number.isInteger(Number(specs.quantity_precision)) && Number(specs.quantity_precision) >= 0 && Number(specs.quantity_precision) <= 12, "invalid quantity precision");
  assert(Number.isInteger(Number(specs.price_precision)) && Number(specs.price_precision) >= 0 && Number(specs.price_precision) <= 12, "invalid price precision");
  assert(Number(specs.taker_fee_rate) >= 0, "invalid taker fee rate");

  for (const [label, rows, step] of [["M1", input.candlesM1, MINUTE], ["M5", input.candlesM5, FIVE_MINUTES]]) {
    let previous = -Infinity;
    for (const row of rows) {
      const t = Number(row.open_time);
      assert(Number.isSafeInteger(t) && t % step === 0 && t > previous, label + " timestamps must be aligned, unique and chronological");
      assert(["open","high","low","close","volume"].every(k => row[k] != null && finite(row[k])),
        label + " candle has missing or non-numeric OHLCV");
      assert(Number(row.low) > 0 && Number(row.high) >= Math.max(Number(row.open), Number(row.close), Number(row.low)) &&
        Number(row.low) <= Math.min(Number(row.open), Number(row.close)), label + " candle OHLC is inconsistent");
      assert(Number(row.volume) >= 0, label + " volume cannot be negative");
      previous = t;
    }
  }
  assert(input.replayEnd != null, "replayEnd is required");
  const end = Number(input.replayEnd);
  assert(Number.isSafeInteger(end) && end > Number(input.candlesM1[0].open_time), "replayEnd must be an epoch-millisecond timestamp");
  assert(Number(input.candlesM1.at(-1).open_time) + MINUTE <= end, "last M1 candle must be closed by replayEnd");
  assert(input.candlesM5.every(c => Number(c.open_time) + FIVE_MINUTES <= end),
    "unfinished or future M5 candles are forbidden");
  assert(Number.isSafeInteger(Number(specs.collected_at)) && Number(specs.collected_at) <= end, "contract metadata timestamp must be valid and no later than replayEnd");
  let previousCollected = -Infinity;
  let previousObserved = -Infinity;
  for (const q of input.quotes) {
    assert(finite(q.bid) && finite(q.ask) && Number(q.bid) > 0 && Number(q.ask) >= Number(q.bid), "invalid Bid/Ask snapshot");
    assert(q.observed_at != null && q.collected_at != null &&
      Number.isSafeInteger(Number(q.observed_at)) && Number.isSafeInteger(Number(q.collected_at)),
      "quote timestamps must be non-null integer milliseconds");
    assert(Number(q.collected_at) > previousCollected, "quote collection timestamps must be unique and chronological");
    assert(Number(q.observed_at) >= previousObserved, "quote exchange timestamps must be chronological");
    assert(Number(q.collected_at) <= end && Number(q.observed_at) <= end, "quotes after replayEnd are forbidden");
    previousCollected = Number(q.collected_at);
    previousObserved = Number(q.observed_at);
  }
  return { end, specs };
}

function latestQuoteAtOrAfter(quotes, time, pricePrecision, maxExchangeLag = MAX_QUOTE_RECEIPT_AGE_MS) {
  return quotes.find(q => Number(q.observed_at) >= time &&
    Number(q.observed_at) - time <= maxExchangeLag &&
    isFreshPaperQuote(q, Number(q.collected_at), MAX_QUOTE_RECEIPT_AGE_MS,
      5 * (10 ** -Number(pricePrecision)))) ?? null;
}

function continuousM5(rows, slot) {
  const closed = rows.filter(c => Number(c.open_time) + FIVE_MINUTES <= slot);
  if (closed.length < 2 || Number(closed.at(-1).open_time) !== slot - FIVE_MINUTES) return false;
  return closed.every((c, i, a) => i === 0 || Number(c.open_time) - Number(a[i - 1].open_time) === FIVE_MINUTES);
}

export function calculateNetProfitFactor(trades) {
  if (!Array.isArray(trades)) throw new TypeError("closed trades must be an array");
  const closed = trades.filter(trade => trade?.status === "CLOSED");
  if (closed.some(trade => typeof trade.netPnlUsdt !== "number" || !Number.isFinite(trade.netPnlUsdt))) {
    throw new TypeError("closed trade net PnL must be finite");
  }
  if (!closed.length) return null;
  const profit = closed.reduce((sum, trade) => sum + Math.max(0, Number(trade.netPnlUsdt)), 0);
  const loss = closed.reduce((sum, trade) => sum + Math.max(0, -Number(trade.netPnlUsdt)), 0);
  // Undefined when there is no realized net loss; do not report Infinity.
  return loss > 0 ? profit / loss : null;
}

export function calculateCostSensitivity(trades, contractSpecs) {
  if (!Array.isArray(trades) || !contractSpecs ||
      !Number.isFinite(Number(contractSpecs.taker_fee_rate)) ||
      Number(contractSpecs.taker_fee_rate) < 0 ||
      !Number.isInteger(Number(contractSpecs.price_precision)) ||
      Number(contractSpecs.price_precision) < 0 || Number(contractSpecs.price_precision) > 12) {
    throw new TypeError("invalid_cost_sensitivity_inputs");
  }
  const closed = trades.filter(t => t?.status === "CLOSED");
  const tick = 10 ** -Number(contractSpecs.price_precision);
  const feeRate = Number(contractSpecs.taker_fee_rate);
  const scenarios = [
    { id: "BASE", feeMultiplier: 1, ticksPerSide: 1 },
    { id: "FEE_1_5X", feeMultiplier: 1.5, ticksPerSide: 1 },
    { id: "FEE_2X", feeMultiplier: 2, ticksPerSide: 1 },
    { id: "SLIPPAGE_2_TICKS", feeMultiplier: 1, ticksPerSide: 2 },
    { id: "SLIPPAGE_3_TICKS", feeMultiplier: 1, ticksPerSide: 3 },
    { id: "STRESS_2X_FEE_3_TICKS", feeMultiplier: 2, ticksPerSide: 3 }
  ];
  return scenarios.map(scenario => {
    let gross = 0, fees = 0, slippage = 0;
    for (const trade of closed) {
      const multiplier = Number(trade.actualNotionalUsdt) / Number(trade.entryPrice);
      if (![trade.grossPnlUsdt, trade.entryPrice, trade.exitPrice, multiplier].every(Number.isFinite) ||
          Number(trade.entryPrice) <= 0 || Number(trade.exitPrice) <= 0 || multiplier <= 0) {
        throw new TypeError("closed_trade_missing_cost_sensitivity_fields");
      }
      gross += Number(trade.grossPnlUsdt);
      fees += (Number(trade.entryPrice) + Number(trade.exitPrice)) * multiplier *
        feeRate * scenario.feeMultiplier;
      slippage += tick * multiplier * 2 * scenario.ticksPerSide;
    }
    return {
      id: scenario.id, feeMultiplier: scenario.feeMultiplier,
      slippageTicksPerSide: scenario.ticksPerSide,
      closedTrades: closed.length, grossPnlUsdt: gross,
      feesUsdt: fees, slippageUsdt: slippage,
      totalCostsUsdt: fees + slippage,
      netPnlUsdt: gross - fees - slippage,
      profitFactor: calculateNetProfitFactor(closed.map(t => ({
        status: "CLOSED",
        netPnlUsdt: Number(t.grossPnlUsdt) -
          (Number(t.entryPrice) + Number(t.exitPrice)) *
            (Number(t.actualNotionalUsdt) / Number(t.entryPrice)) *
            feeRate * scenario.feeMultiplier -
          tick * (Number(t.actualNotionalUsdt) / Number(t.entryPrice)) * 2 *
            scenario.ticksPerSide
      })))
    };
  });
}

export function replayGoldScalper(input) {
  const { end, specs } = validateReplayFixture(input);
  const m1 = input.candlesM1;
  const m5 = input.candlesM5;
  const quotes = input.quotes;
  const forecasts = [];
  const trades = [];
  let active = null;

  // Replay only boundaries supported by a fully closed M1 and M5 history.
  const boundaries = [...new Set(m1.map(c => Number(c.open_time) + MINUTE)
    .filter(t => t % FIVE_MINUTES === 0 && t <= end))].sort((a,b) => a-b);

  for (const slot of boundaries) {
    if (active?.releaseAt != null && active.releaseAt <= slot) active = null;
    const history = m1.filter(c => Number(c.open_time) + MINUTE <= slot);
    if (history.length < 55 || !continuousM5(m5, slot) || Number(specs.collected_at) > slot) continue;
    // Use the first available post-boundary snapshot as the decision-time quote;
    // later snapshots remain eligible only for a subsequent entry/exit event.
    const quote = quotes.find(q => Number(q.collected_at) >= slot &&
      Number(q.collected_at) <= Math.min(end, slot + MAX_QUOTE_RECEIPT_AGE_MS));
    if (!quote) continue;
    const forecast = buildPaperForecast(history, slot, quote, specs, Number(quote.collected_at));
    if (!forecast) continue;
    const record = { id: forecast.id, side: forecast.side, createdAt: slot,
      expiresAt: forecast.expiresAt, status: forecast.tradeAllowed ? "PENDING_ENTRY" : "NO_TRADE",
      reason: forecast.noTradeReason ?? null, entryMin: forecast.entryMin,
      entryMax: forecast.entryMax, takeProfit: forecast.takeProfit, stopLoss: forecast.stopLoss };
    if (active) {
      record.status = "OBSERVATION_ONLY";
      record.reason = "ONE_ACTIVE_TRADE_LIMIT";
      forecasts.push(record);
      continue;
    }
    forecasts.push(record);
    if (!forecast.tradeAllowed) continue;

    const entryQuote = quotes.find(q => Number(q.collected_at) > Number(quote.collected_at) &&
      Number(q.collected_at) < forecast.expiresAt &&
      isFreshPaperQuote(q, Number(q.collected_at), MAX_QUOTE_RECEIPT_AGE_MS,
        5 * (10 ** -Number(specs.price_precision))) &&
      (forecast.side === "LONG" ? Number(q.ask) : Number(q.bid)) >= forecast.entryMin &&
      (forecast.side === "LONG" ? Number(q.ask) : Number(q.bid)) <= forecast.entryMax);
    if (!entryQuote) {
      if (end < forecast.expiresAt) {
        record.status = "PENDING_UNRESOLVED";
        record.reason = "REPLAY_WINDOW_ENDED_BEFORE_ENTRY_EXPIRY";
        trades.push({ ...record });
        active = { releaseAt: forecast.expiresAt };
        break;
      }
      record.status = "NOT_FILLED";
      record.reason = "NO_RECORDED_ENTRY_SNAPSHOT_IN_ZONE";
      continue;
    }

    const entryPrice = forecast.side === "LONG" ? Number(entryQuote.ask) : Number(entryQuote.bid);
    const rawQty = PAPER_POSITION_NOTIONAL_USDT / (entryPrice * Number(specs.contract_size));
    const scale = 10 ** Number(specs.quantity_precision);
    const quantity = Math.floor(rawQty * scale + 1e-10) / scale;
    const actualNotional = quantity * entryPrice * Number(specs.contract_size);
    if (quantity < Number(specs.min_quantity) || actualNotional < Number(specs.min_notional_usdt)) {
      record.status = "NOT_FILLED";
      record.reason = "CONTRACT_MINIMUM_NOT_MET";
      continue;
    }
    const holdingMs = Math.max(FIVE_MINUTES, forecast.expiresAt - slot);
    active = {
      tradeId: forecast.id, side: forecast.side, status: "OPEN",
      filled_at: Number(entryQuote.collected_at), entry_observed_at: Number(entryQuote.observed_at),
      entry_price: entryPrice, quantity, contract_size: Number(specs.contract_size),
      taker_fee_rate: Number(specs.taker_fee_rate), price_precision: Number(specs.price_precision),
      stop_loss: forecast.stopLoss, take_profit: forecast.takeProfit,
      timeout_at: Number(entryQuote.collected_at) + holdingMs,
      position_notional_usdt: actualNotional
    };
    record.status = "OPEN";
    record.entryObservedAt = active.entry_observed_at;
    record.entryPrice = entryPrice;
    record.quantity = quantity;
    record.actualNotionalUsdt = actualNotional;

    // Evaluate only candles fully closed by replayEnd; pre-entry M1 is excluded by
    // the production barrier resolver. Trigger time is the candle close, not its open.
    const closedAfterEntry = m1.filter(c => Number(c.open_time) + MINUTE <= end);
    const trigger = findPaperBarrierTrigger(active, closedAfterEntry, end);
    const triggerAt = trigger ? (trigger.reason === "DATA_GAP"
      ? Number(trigger.candleOpenTime ?? (active.entry_observed_at + MINUTE))
      : Number(trigger.candleOpenTime) + MINUTE) : null;
    const timeoutAt = active.timeout_at <= end ? active.timeout_at : null;
    const useBarrier = triggerAt != null && triggerAt <= end &&
      (timeoutAt == null || triggerAt <= timeoutAt);
    const effectiveTrigger = useBarrier ? trigger : null;
    const exitEventAt = useBarrier ? triggerAt : timeoutAt;
    if (exitEventAt == null) {
      trades.push({ ...record, status: "OPEN_UNRESOLVED", reason: "REPLAY_WINDOW_ENDED_BEFORE_EXIT" });
      active = { ...active, unresolved: true };
      break;
    }
    const exitQuote = latestQuoteAtOrAfter(quotes, exitEventAt, Number(specs.price_precision));
    if (!exitQuote) {
      trades.push({ ...record, status: "OPEN_UNRESOLVED", reason: "NO_EXECUTABLE_QUOTE_AFTER_EXIT_EVENT",
        exitEventAt, barrier: effectiveTrigger?.reason ?? "TIME_EXIT" });
      active = { ...active, unresolved: true };
      break;
    }
    const reason = effectiveTrigger?.reason ?? "TIME_EXIT";
    const exitPrice = conservativePaperExitPrice(active, exitQuote, reason);
    const accounting = calculatePaperCloseAccounting(active, exitPrice, reason, Number(exitQuote.collected_at));
    record.status = "CLOSED";
    trades.push({ ...record, status: "CLOSED", exitReason: reason, exitPrice,
      exitObservedAt: Number(exitQuote.observed_at), triggerCandleOpenTime: effectiveTrigger?.candleOpenTime ?? null,
      ambiguousBarrier: Boolean(effectiveTrigger?.ambiguous), ...accounting });
    // The trade remains the sole active position until the exit snapshot itself
    // has been observed; later forecast boundaries before that time stay observational.
    active = { releaseAt: Number(exitQuote.collected_at) };
  }

  const closed = trades.filter(t => t.status === "CLOSED");
  return {
    schemaVersion: 1, symbol: SYMBOL, replayEnd: end,
    executionEvidence: "RECORDED_ONE_MINUTE_BID_ASK_SNAPSHOT_PROXY",
    limitations: [
      "A sampled quote is a proxy, not an exchange-confirmed fill or queue-position model.",
      "One quote snapshot per minute cannot reconstruct intraminute spread, depth, latency or slippage.",
      "TP/SL path uses closed M1 OHLC; same-candle ambiguity is resolved SL-first.",
      "The configured one-tick-per-side slippage assumption is provisional, not calibrated."
    ],
    forecastCount: forecasts.length,
    forecastStatusCounts: Object.fromEntries([...new Set(forecasts.map(f=>f.status))].map(s=>[s,forecasts.filter(f=>f.status===s).length])),
    closedTrades: closed.length,
    unresolvedTrades: trades.filter(t=>t.status==="OPEN_UNRESOLVED").length,
    pendingEntries: trades.filter(t=>t.status==="PENDING_UNRESOLVED").length,
    netPnlUsdt: closed.reduce((s,t)=>s+t.netPnlUsdt,0),
    netProfitFactor: calculateNetProfitFactor(closed),
    costSensitivity: calculateCostSensitivity(trades, specs),
    forecasts, trades
  };
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  const chunks = [];
  let inputBytes = 0;
  for await (const chunk of process.stdin) {
    inputBytes += chunk.length;
    if (inputBytes > MAX_INPUT_BYTES) throw new RangeError("replay input exceeds 32 MiB");
    chunks.push(chunk);
  }
  const result = replayGoldScalper(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}
