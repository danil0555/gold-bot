// Deterministic, advisory-only monitor for one manually managed GOLD virtual position.
// It never places orders, moves stops, or claims that a touched level was filled.

export const MONITOR_VERSION = "position-monitor-v1";
export const DEFAULT_MONITOR_CONFIG = Object.freeze({
  quoteMaxAgeMs: 10_000,
  quoteFutureToleranceMs: 5_000,
  maxSpreadPct: 0.0008,
  nearStopAtrFraction: 0.25,
  invalidationConfirmations: 2,
  alertCooldownMs: 60_000,
  takerFeePctPerSide: 0.0005,
});

function finitePositive(value) {
  return Number.isFinite(value) && value > 0;
}
function validSide(side) {
  return side === "LONG" || side === "SHORT";
}
function validPosition(position) {
  if (!position || !validSide(position.side)) return false;
  if (![position.entryPrice, position.stopLoss, position.takeProfit, position.notionalUsdt].every(finitePositive)) return false;
  if (position.side === "LONG") return position.stopLoss < position.entryPrice && position.takeProfit > position.entryPrice;
  return position.takeProfit < position.entryPrice && position.stopLoss > position.entryPrice;
}
function quoteIsUsable(quote, now, config) {
  if (!quote || !finitePositive(quote.bid) || !finitePositive(quote.ask) ||
      quote.ask < quote.bid || !Number.isFinite(quote.observedAt)) return false;
  const age = now - quote.observedAt;
  return age >= -config.quoteFutureToleranceMs && age <= config.quoteMaxAgeMs;
}
function executablePrice(side, quote) {
  return side === "LONG" ? quote.bid : quote.ask;
}
function pnlAt(position, exitPrice, feePctPerSide) {
  const quantity = position.notionalUsdt / position.entryPrice;
  const direction = position.side === "LONG" ? 1 : -1;
  const gross = (exitPrice - position.entryPrice) * quantity * direction;
  const fees = (position.entryPrice + exitPrice) * quantity * feePctPerSide;
  return { grossUsdt: gross, estimatedFeesUsdt: fees, estimatedNetUsdt: gross - fees };
}
function emit(level, code, message, now, state, config) {
  const same = state.lastAlertCode === code;
  const cooling = same && now - state.lastAlertAt < config.alertCooldownMs;
  if (cooling) return { alert: null, state };
  return {
    alert: { level, code, message, createdAt: now, advisoryOnly: true },
    state: { ...state, lastAlertCode: code, lastAlertAt: now },
  };
}

export function calculatePositionRisk(position, depositUsdt, feePctPerSide = DEFAULT_MONITOR_CONFIG.takerFeePctPerSide) {
  if (!validPosition(position) || !finitePositive(depositUsdt) ||
      !Number.isFinite(feePctPerSide) || feePctPerSide < 0 || feePctPerSide > 0.02) {
    return { ready: false, reason: "INVALID_RISK_INPUT" };
  }
  const quantity = position.notionalUsdt / position.entryPrice;
  const stopDistance = Math.abs(position.entryPrice - position.stopLoss) * quantity;
  const estimatedFees = (position.entryPrice + position.stopLoss) * quantity * feePctPerSide;
  const riskUsdt = stopDistance + estimatedFees;
  return {
    ready: true,
    quantity,
    stopDistanceUsdt: stopDistance,
    estimatedRoundTripFeesUsdt: estimatedFees,
    maxLossAtStopUsdt: riskUsdt,
    depositRiskPct: riskUsdt / depositUsdt * 100,
    excludesFundingSlippageGapsAndLiquidation: true,
  };
}

export function evaluatePositionMonitor({
  position, quote, analysis = {}, now, previousState = {}, config = {},
}) {
  const settings = { ...DEFAULT_MONITOR_CONFIG, ...config };
  const state = {
    invalidationStreak: Number.isInteger(previousState.invalidationStreak) ? previousState.invalidationStreak : 0,
    lastEvaluatedCandleTime: Number.isFinite(previousState.lastEvaluatedCandleTime) ? previousState.lastEvaluatedCandleTime : null,
    lastAlertCode: typeof previousState.lastAlertCode === "string" ? previousState.lastAlertCode : null,
    lastAlertAt: Number.isFinite(previousState.lastAlertAt) ? previousState.lastAlertAt : -Infinity,
  };
  if (!Number.isFinite(now) || !validPosition(position)) {
    return { ready: false, status: "INVALID_POSITION", alert: null, state, reason: "INVALID_INPUT" };
  }
  if (!quoteIsUsable(quote, now, settings)) {
    return {
      ready: true, status: "DATA_STALE", alert: {
        level: "WARNING", code: "DATA_STALE",
        message: "Нет свежей проверенной котировки. Оценка сопровождения приостановлена; не принимай решение по устаревшей цене.",
        createdAt: now, advisoryOnly: true,
      }, state, executablePrice: null, pnl: null,
    };
  }
  if (analysis.dataStale === true) {
    const spread = quote.ask - quote.bid;
    const mid = (quote.ask + quote.bid) / 2;
    const price = executablePrice(position.side, quote);
    return {
      ready: true, status: "DATA_STALE", executablePrice: price, spread,
      spreadPct: spread / mid, pnl: pnlAt(position, price, settings.takerFeePctPerSide), state,
      alert: {
        level: "WARNING", code: "CLOSED_CANDLE_STALE",
        message: "Нет свежей подтверждённой закрытой 1m свечи. Структурный мониторинг приостановлен; расчётная цена и PnL не подтверждают сохранность сценария.",
        createdAt: now, advisoryOnly: true,
      },
    };
  }

  const spread = quote.ask - quote.bid;
  const mid = (quote.ask + quote.bid) / 2;
  const spreadPct = spread / mid;
  const price = executablePrice(position.side, quote);
  const pnl = pnlAt(position, price, settings.takerFeePctPerSide);
  const crossedStop = position.side === "LONG" ? price <= position.stopLoss : price >= position.stopLoss;
  const crossedTarget = position.side === "LONG" ? price >= position.takeProfit : price <= position.takeProfit;

  if (crossedStop || crossedTarget) {
    const code = crossedStop ? "STOP_LEVEL_TOUCHED" : "TARGET_LEVEL_TOUCHED";
    return {
      ready: true, status: code, executablePrice: price, spread, spreadPct, pnl, state,
      alert: {
        level: crossedStop ? "CRITICAL" : "SUCCESS",
        code,
        message: crossedStop
          ? "Цена исполнимой стороны котировки достигла уровня Stop Loss. Это не подтверждение фактического исполнения: проверь цену и состояние позиции у брокера."
          : "Цена исполнимой стороны котировки достигла уровня Take Profit. Это не подтверждение фактического исполнения: проверь цену и состояние позиции у брокера.",
        createdAt: now, advisoryOnly: true,
      },
    };
  }

  if (spreadPct > settings.maxSpreadPct) {
    const result = emit("WARNING", "SPREAD_TOO_WIDE",
      "Спред расширен относительно заданного лимита. Новые входы и решения о перевороте лучше отложить до нормализации ликвидности.",
      now, state, settings);
    return { ready: true, status: "EXECUTION_RISK", executablePrice: price, spread, spreadPct, pnl, ...result };
  }

  const atr = Number(analysis.atr);
  const stopDistance = Math.abs(price - position.stopLoss);
  const nearStop = finitePositive(atr) && stopDistance <= atr * settings.nearStopAtrFraction;
  const candleTime = Number(analysis.closedCandleTime);
  const isNewClosedCandle = Number.isFinite(candleTime) && candleTime > state.lastEvaluatedCandleTime;
  const invalidated = analysis.structureInvalidated === true;

  if (isNewClosedCandle) {
    state.invalidationStreak = invalidated ? state.invalidationStreak + 1 : 0;
    state.lastEvaluatedCandleTime = candleTime;
  }

  if (state.invalidationStreak >= settings.invalidationConfirmations) {
    const result = emit("CRITICAL", "EXIT_REVIEW",
      "Структура, на которой основывался вход, подтверждённо нарушена на нескольких закрытых свечах. Пересмотри сделку и вручную реши, закрывать ли её; автоматического закрытия нет.",
      now, state, settings);
    return { ready: true, status: "EXIT_REVIEW", executablePrice: price, spread, spreadPct, pnl, ...result };
  }

  if (nearStop) {
    const result = emit("WARNING", "NEAR_STOP",
      "Цена приблизилась к Stop Loss. Проверь риск и качество котировки; уровень не перемещается автоматически.",
      now, state, settings);
    return { ready: true, status: "NEAR_STOP", executablePrice: price, spread, spreadPct, pnl, ...result };
  }

  if (analysis.oppositeSetupQualified === true) {
    const result = emit("INFO", "OPPOSITE_SETUP_WATCH",
      "Появился отдельный подтверждённый кандидат в противоположную сторону. Текущая позиция не закрывается автоматически; сначала отдельно оцени её выход.",
      now, state, settings);
    return { ready: true, status: "OPPOSITE_SETUP_WATCH", executablePrice: price, spread, spreadPct, pnl, ...result };
  }

  return {
    ready: true,
    status: state.invalidationStreak ? "CAUTION" : "POSITION_OK",
    executablePrice: price, spread, spreadPct, pnl, state,
    alert: state.invalidationStreak ? {
      level: "WARNING", code: "STRUCTURE_WEAKENING",
      message: "Есть первое подтверждение ослабления структуры. Для рекомендации пересмотреть выход ждём следующее закрытие свечи.",
      createdAt: now, advisoryOnly: true,
    } : null,
  };
}
