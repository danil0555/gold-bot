# GOLD SCALPER — обзор внешних исследований торговых методов на золоте

Дата: 2026-12-23  
Статус: предварительный evidence review, не торговая рекомендация и не изменение production-логики.

## Цель
Собрать публичные эмпирические результаты по XAU/USD и биржевым фьючерсам на золото, чтобы выбрать кандидатов для собственного воспроизводимого тестирования. Нельзя переносить чужие параметры или доходность в бота без независимого replay на целевом инструменте BingX и реалистичной модели исполнения.

## Главный вывод
На текущем этапе нет оснований объявлять одну стратегию «самой прибыльной» или переносить её прямо в GOLD SCALPER. Литература показывает противоречивые результаты, особенно для intraday technical rules. Самые полезные выводы — не готовые сигналы, а направления исследования: режимно-зависимый trend/momentum, внутридневная сезонность/ликвидность, фильтрация макро-событий и строгая проверка после издержек с поправкой на множественный перебор.

## Источники и результаты

### 1. Baur, Dichtl, Drobetz, Wendt (2020), “Investing in gold – Market timing or buy-and-hold?”
- Журнал: International Review of Financial Analysis, Vol. 71, Article 101281.
- DOI: https://doi.org/10.1016/j.irfa.2018.11.008
- Проверено более 4 000 сезонных, технических и фундаментальных timing-стратегий.
- Некоторые правила показывали рыночный timing и экономический выигрыш в обычных backtests, но результаты не выдерживали data-snooping corrections и зависели от конкретных периодов. Авторы трактуют результаты как поддержку эффективности рынка золота.
- Значение для нас: нельзя выбирать победителя из тысяч вариантов по одному историческому максимуму; обязателен контроль множественного тестирования (SPA/Reality Check/Deflated Sharpe или аналог).

### 2. Batten et al. (2018), “Does intraday technical trading have predictive power in precious metal markets?”
- Journal of International Financial Markets, Institutions and Money, Vol. 52, pp. 102–113.
- DOI: https://doi.org/10.1016/j.intfin.2017.06.005
- Spot gold/silver, 5-minute интервалы, 2008–2015; простые, экспоненциальные и взвешенные moving-average rules; исследовано 66 297 комбинаций правил для каждого рынка.
- Стандартные настройки не показали предсказуемости; отдельные более длинные комбинации для золота показали статистическую предсказуемость. Авторы также рассматривали in-sample/out-of-sample и bootstrap.
- Значение: тестировать не только стандартные EMA 9/21/50, но и более медленные горизонты/режимы. Однако результат не равен доказанной чистой прибыли после всех современных расходов и не гарантирует перенос на другой feed/venue.

### 3. Jin (2022), “Performance of intraday technical trading in China’s gold market”
- Journal of International Financial Markets, Institutions and Money, Vol. 76, Article 101481.
- DOI: https://doi.org/10.1016/j.intfin.2021.101481
- 5-minute данные наиболее активного фьючерса Shanghai Futures Exchange, 12 Mar 2018 — 10 Mar 2021.
- После учёта data snooping, transaction costs, market conditions и частоты ребалансировки устойчивое out-of-sample преимущество intraday technical rules не подтвердилось.
- Значение: сильное предостережение против «оптимизации индикатора» и против принятия внутридневного edge без costs + OOS. Shanghai futures не тождественны BingX GOLD CFD/контракту, поэтому это общий риск, не прямой прогноз для нашего рынка.

### 4. Cohen (2022), “Algorithmic Strategies for Precious Metals Price Forecasting”
- Mathematics 10(7), 1134.
- DOI: https://doi.org/10.3390/math10071134
- 20 лет дневных OHLC данных пяти фьючерсов на драгоценные металлы; 10 лет обучения/оптимизации и 10 лет тестирования. Сравнивались linear regression, Darvas boxes и Bollinger Bands; оптимизация particle swarm.
- Для золота линейная регрессия была лучшей из трёх по направлению/результатам системы. В таблицах золота win rate около 43–46% и PF около 1.06–1.32 для ряда linear-regression настроек; это не высокий win rate. Bollinger-подход мог показывать win rate около 60%+, но PF около 1.0–1.25 в отдельных настройках. Высокий процент выигрышей сам по себе не доказывает превосходство.
- Ограничения: дневной, а не минутный горизонт; оптимизация по NP/PF/PP; нельзя напрямую переносить результаты на 1m/5m leveraged execution. В доступном описании не установлено, что модель расходов полностью эквивалентна нашему BingX исполнению.
- Значение: включить regression/trend slope и Bollinger mean-reversion как исследовательские baselines, но проверять на нашем датасете.

### 5. Szakmary, Shen, Sharma (2010), “Trend-following trading strategies in commodity futures: A re-examination”
- Journal of Banking & Finance 34(2), pp. 409–426.
- DOI: https://doi.org/10.1016/j.jbankfin.2009.08.004
- 48 лет месячных данных по 28 commodity futures markets. Dual moving-average crossover и channel rules показывали положительную среднюю excess return после транзакционных издержек как минимум в 22 из 28 рынков; pooled результаты устойчивы в разных подпериодах и к ряду data-mining adjustments.
- Значение: сильное общее основание включить trend-following/channel breakout как benchmark для commodity futures. Это pooled multi-commodity, месячная частота; это не доказательство прибыльности GOLD intraday scalp.

### 6. Intraday microstructure / сезонность драгоценных металлов
- “Stylized facts of intraday precious metals”, PLOS ONE (2017), https://doi.org/10.1371/journal.pone.0174232
- 5-minute данные gold/silver/platinum/palladium за May 2000 — Apr 2015. Обнаружены устойчивые внутридневные периодические структуры returns, volatility, volume и bid-ask spread; объём/активность связаны с открытием европейских и североамериканских рынков, наиболее активный период в исследованной выборке — пересечение сессий.
- Iwatsubo, Watkins, Xu (2018), https://doi.org/10.1016/j.jcomm.2018.01.002 (страница проекта RIETI: https://www.rieti.go.jp/en/publications/summary/17110007.html)
- Минутные bid/ask futures data Tokyo и New York; информированная торговля преобладала в New York day session, тогда как в Tokyo чаще была uninformed activity.
- Значение: добавить session/time-of-day features и оценку реального spread/liquidity; не открывать сделки только потому, что «сессия активная». Все сессионные интервалы хранить в UTC и учитывать DST.

### 7. Макро-факторы
- Chicago Fed Letter (2021), “What Drives Gold Prices?”: https://www.chicagofed.org/publications/chicago-fed-letter/2021/464
- Обсуждаются инфляционные ожидания, реальные процентные ставки и пессимизм/макроэкономическая неопределённость как важные факторы долгосрочного ценообразования золота.
- Значение: в будущий regime/news filter добавить real yields/USD и календарь крупных макро-релизов как контекст/запрет или риск-флаг, а не как прямой 1m entry trigger.

## Что НЕ принимаем за доказательство
- Рекламные backtests, скриншоты TradingView/MT5 и ролики без исходных данных, полной истории сделок, издержек и независимого holdout.
- Высокий win rate без payoff ratio, expectancy и tail loss.
- Доходность, полученная подбором тысяч параметров на одном и том же периоде.
- Backtest на XAUUSD CFD как автоматический эквивалент BingX GOLD futures: различаются котировки, часы, funding/swap, spread, contract specification и исполнение.
- Любой прогноз цены или markout как реальный fill/PnL.

## Предварительный список кандидатов для нашего research-only benchmark
1. Regime-gated trend following: higher-timeframe direction + channel/EMA slope; вход только на 1m/5m подтверждении, отдельно long и short.
2. Volatility breakout + retest: диапазон сессии/локальный канал, ATR-normalized breakout, подтверждение закрытием и тестом уровня.
3. Mean reversion / zone rejection: возврат от заранее подтверждённой зоны, только при range regime; запрет против сильного тренда.
4. Intraday session model: час/сессия, realized volatility, volume, spread; оценить не только returns, но и стоимость исполнения.
5. Macro-event risk filter: заранее известные CPI, NFP, FOMC и другие важные релизы; сравнить фильтр/без фильтра, не использовать будущие значения.
6. Lightweight statistical model: lagged returns, realized volatility, regression slope, USD/real-yield context; только walk-forward, простые признаки, benchmark vs naive.
7. Order-flow / spread-aware confirmation: bid/ask, imbalance и depth только после проверки качества реальных feed snapshots и задержек.

## Протокол проверки перед внедрением
- Получить максимально длинную качественную историю именно целевого BingX инструмента; отдельно установить дату листинга/изменения спецификации. Для периода до доступности целевого контракта использовать COMEX/XAUUSD только как внешний исследовательский proxy, не смешивать ряды без явной маркировки.
- Единая временная шкала UTC, closed-candle only, отсутствие look-ahead, point-in-time макроданных, корректная обработка пропусков и смены контрактов.
- Walk-forward / anchored OOS по временным блокам; последний holdout не трогать до финальной оценки. Purge/embargo для пересекающихся label horizons.
- Считать spread, taker/maker fees по фактической спецификации BingX, slippage, funding, latency, gaps, adverse selection; стресс-тестировать удвоенные издержки.
- Baselines: buy/hold для долгого горизонта, always-flat, random entries с тем же временем удержания/риском, простые trend и mean-reversion.
- Метрики: net expectancy в R и USDT, win rate, average win/loss, Profit Factor, Sharpe/Sortino, max drawdown, tail loss, turnover, exposure, число независимых сделок, стабильность по годам/сессиям/long-short.
- Коррекция множественного тестирования и cluster/block bootstrap; не считать перекрывающиеся сделки независимыми.
- Отдельные отчёты long и short; сравнить режимы trend/range/high-volatility/news.
- Сначала offline replay, затем shadow forecasts/markout; ни один research результат не меняет Strategy A/B, production runtime, риск или real-trading флаг без отдельного решения пользователя.

## Следующий этап
Сначала изучить первичные источники/полные методологии, затем построить research matrix с формальными правилами, параметрическими диапазонами и единым backtest harness. Не добавлять все найденные индикаторы в live engine. Сначала получить доказательство edge на независимом holdout после costs.
