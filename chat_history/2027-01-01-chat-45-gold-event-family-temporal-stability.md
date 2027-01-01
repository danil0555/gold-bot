# Чат №45 — GOLD event-family temporal stability — 2027-01-01

## Цель
Проверить, сохраняются ли описательные характеристики четырёх замороженных семейств событий GOLD между первыми 60 днями и последними 30 днями 90-дневного M1 архива. Пороги детектора не менялись и не подбирались по результатам.

## Источники и целостность
- GitHub Actions artifact: `18318026137`, `multiasset-90d-public-research.zip`.
- SHA-256 ZIP: `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645` (совпадает с ранее зафиксированным).
- GOLD: 129,600 непрерывных M1 свечей, 2026-10-02 08:34 UTC — 2026-12-31 08:34 UTC (правая граница исключена).
- Detector: `gold-m1-movement-events-v2`, source SHA `df72e0a854b636110f5594cce3db8984acb52ae7`.
- Независимая повторная реализация совпала с исходным summary: 32,203 raw events; IMPULSE_EXPANSION 12,276; RANGE_BREAKOUT 11,453; FAILED_BREAKOUT_REVERSAL 6,596; PRE_BREAKOUT_COMPRESSION 1,878; 26,964 уникальных timestamp+side. Это подтверждает точное воспроизведение семейных totals до расчёта outcomes.

## Методика
- Ровно замороженные пороги v2, без tuning.
- Разрез: первые 60 суток от начала архива против последних 30 суток; граница 2026-12-01 08:34 UTC.
- `detectedAt` — закрытие trigger candle; он отображается на open_time следующей M1 свечи. Outcome включает ровно следующие пять полных M1 свечей, не trigger candle.
- ATR proxy — медиана true range из 19 доступных наблюдений в 20 предшествующих M1 барах, строго до trigger candle; только past data.
- Для каждой стороны favorable/adverse excursion считается от trigger close; порог — 1× ATR proxy. Signed close — направленный markout закрытия пятой post-signal свечи относительно trigger close. Positive close — доля signed close > 0.
- Сегменты не склеиваются через пропуски. GOLD архив непрерывный.
- Это overlapping candle markouts, а не сделки, fills, win rate или net PnL. Нет Bid/Ask, spread, depth, fees, funding, latency и slippage.

## Результаты: первые 60 дней → последние 30 дней

Все проценты — доли внутри соответствующего семейства и стороны. Median signed close показан в ATR proxy.

### IMPULSE_EXPANSION
| Side | 60d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close | 30d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| LONG | 4,286 | 69.5% | 62.3% | +0.167 | 2,117 | 63.6% | 63.2% | 0.000 |
| SHORT | 4,021 | 68.6% | 63.9% | 0.000 | 1,852 | 63.6% | 64.1% | 0.000 |

### RANGE_BREAKOUT
| Side | 60d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close | 30d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| LONG | 3,711 | 61.7% | 62.5% | -0.011 | 1,890 | 59.5% | 61.1% | -0.011 |
| SHORT | 3,964 | 61.2% | 61.5% | -0.002 | 1,888 | 56.8% | 60.0% | -0.132 |

### FAILED_BREAKOUT_REVERSAL
| Side | 60d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close | 30d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| LONG | 2,261 | 56.0% | 59.0% | -0.091 | 1,148 | 55.9% | 56.5% | 0.000 |
| SHORT | 2,103 | 57.1% | 58.8% | -0.011 | 1,083 | 59.2% | 55.6% | 0.000 |

### PRE_BREAKOUT_COMPRESSION
| Side | 60d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close | 30d n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| LONG | 691 | 50.5% | 52.0% | -0.035 | 263 | 50.6% | 49.4% | -0.039 |
| SHORT | 659 | 51.4% | 48.3% | +0.032 | 265 | 49.4% | 55.8% | -0.125 |

## Coarse UTC session cross-check (весь архив)
Buckets: Asia 00:00–06:59; Europe 07:00–12:59; US 13:00–20:59; Late 21:00–23:59. Это описательная разбивка, не отдельный независимый тест.

| Family | Session | n | Fav ≥1 ATR | Adv ≥1 ATR | Median signed close | Positive close |
|---|---|---:|---:|---:|---:|---:|
| IMPULSE_EXPANSION | Asia | 3,631 | 68.6% | 59.7% | +0.194 | 52.3% |
| IMPULSE_EXPANSION | Europe | 2,997 | 64.4% | 62.7% | 0.000 | 48.3% |
| IMPULSE_EXPANSION | US | 3,729 | 66.4% | 64.6% | 0.000 | 49.7% |
| IMPULSE_EXPANSION | Late | 1,919 | 71.2% | 68.2% | +0.010 | 50.1% |
| RANGE_BREAKOUT | Asia | 3,580 | 61.0% | 59.2% | 0.000 | 48.7% |
| RANGE_BREAKOUT | Europe | 2,869 | 57.3% | 62.7% | -0.146 | 45.5% |
| RANGE_BREAKOUT | US | 3,733 | 60.6% | 61.7% | -0.030 | 47.7% |
| RANGE_BREAKOUT | Late | 1,271 | 64.3% | 65.2% | 0.000 | 48.1% |
| FAILED_BREAKOUT_REVERSAL | Asia | 1,869 | 55.4% | 56.7% | -0.049 | 47.2% |
| FAILED_BREAKOUT_REVERSAL | Europe | 1,656 | 54.5% | 59.1% | -0.046 | 46.4% |
| FAILED_BREAKOUT_REVERSAL | US | 2,250 | 57.4% | 56.6% | 0.000 | 48.6% |
| FAILED_BREAKOUT_REVERSAL | Late | 820 | 63.5% | 62.1% | 0.000 | 49.1% |
| PRE_BREAKOUT_COMPRESSION | Asia | 482 | 53.7% | 42.1% | +0.131 | 53.7% |
| PRE_BREAKOUT_COMPRESSION | Europe | 373 | 48.3% | 50.7% | -0.046 | 45.8% |
| PRE_BREAKOUT_COMPRESSION | US | 554 | 48.9% | 52.9% | 0.000 | 47.1% |
| PRE_BREAKOUT_COMPRESSION | Late | 469 | 51.6% | 57.6% | -0.141 | 43.5% |

## Интерпретация
1. IMPULSE_EXPANSION — наиболее сильное описательное семейство: в первых 60 днях favourable excursion достигает 1 ATR в 68.6–69.5% случаев, но adverse excursion тоже достигает 1 ATR в 62.3–63.9%. В последние 30 дней favorable снижается до 63.6% на обеих сторонах, а adverse остаётся около 63–64%. Медианный signed close схлопывается к нулю. Это не подтверждает устойчивое направленное продолжение.
2. RANGE_BREAKOUT ослабевает на последних 30 днях, особенно SHORT: favourable 61.2% → 56.8%, median signed close -0.002 → -0.132 ATR. На обеих сторонах adverse не ниже favourable.
3. FAILED_BREAKOUT_REVERSAL не показывает устойчивого направленного close edge. LONG остаётся отрицательным/нулевым по медиане; SHORT медиана около нуля, хотя excursion rates меняются.
4. PRE_BREAKOUT_COMPRESSION — самое малое семейство и слабое по excursion frequency. Небольшой ранний SHORT результат (+0.032 ATR median) исчезает и становится отрицательным (-0.125 ATR) на последних 30 днях. Не использовать это как основание для фильтра.
5. Сессионный срез не спасает картину: положительная close доля в большинстве family/session комбинаций около/ниже 50%; поздняя сессия чаще повышает одновременно favourable и adverse excursions. Исключения вроде PRE_BREAKOUT_COMPRESSION Asia имеют небольшой размер и не подтверждены временной устойчивостью.

## Вывод и решение
- Ни одно семейство не демонстрирует одновременно устойчивую положительную направленную доходность и приемлемое соотношение favorable/adverse excursion в обоих временных отрезках.
- IMPULSE_EXPANSION остаётся лучшим кандидатом для дальнейшего исследования как detector of volatility/opportunity, но не как готовый entry signal.
- Не добавлять session gate, family gate, менять пороги или стратегию на основании этого replay. Не считать favourable excursion вероятностью прибыльной сделки.
- Следующий полезный research gate: отдельно оценить executable entry/exit economics только если появится достоверная историческая Bid/Ask/order-book модель; до этого не делать выводов о net profitability.

## Безопасность и состояние проекта
- Только локальный read-only анализ существующего публичного BingX архивного artifact и source; никаких API запросов к бирже.
- Не менялись strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, migrations, workflows, deployments или PR merges.
- PR #360 остаётся Draft/open/unmerged; PR #359 superseded; PR #355 external GET 503 остаётся без решения.
