# Methodology

All rules below are implemented. Constants live in [`src/config.js`](../src/config.js).

## 1. What the analysis answers

SmartWealth does not know purchase dates, so it cannot compute the return an investor actually earned.
It answers a different question: *how would today's portfolio have behaved over the selected period?*
This is a historical simulation. It carries a selection bias, because today's holdings are chosen with
knowledge of the past, and the interface says so.

## 2. Assumptions

| Topic | Rule | Reason |
|---|---|---|
| Weighting | Target weights = current market value of each holding in the analysis currency | Describes the risk held today |
| Rebalancing | Back to target weights every 13 weeks, on due dates fixed from the start of the period (13, 26, 39...) | Without it, past winners dominate; weekly rebalancing would be unrealistic |
| Costs and taxes | None | Unknown to the application; results are therefore gross |
| Dividends | Reinvested, through adjusted prices | Same treatment for holdings and benchmark |
| Benchmark | SPY, an ETF tracking the S&P 500, adjusted | The index itself cannot be freely reproduced; SPY returns are net of its fees |
| Frequency | Weekly, 52 periods per year | Long adjusted history available with a free key |
| Risk-free rate | One constant annual rate, visible and editable, converted with (1 + r)^(1/52) - 1 | Must match the analysis currency; the value used is always displayed |
| Currency | Every price, benchmark included, is converted to one analysis currency (USD or CAD) before returns are computed | Otherwise a currency move would look like performance |

Converted return: `(1 + r_local) × (1 + r_fx) - 1`. Currency risk is not hedged.
The demo uses a simulated 3% risk-free rate.

## 3. Time alignment

Weekly prices are labelled with the last trading day. In a week with a Friday holiday, a stock is dated
Thursday while an exchange rate is dated Friday (observed: IBM 2026-07-02, EUR/USD 2026-07-03).
Every point is therefore keyed by the Friday of its week. The week in progress is excluded.

## 4. Data quality checks

| Check | Rule |
|---|---|
| Completeness | weeks available / weeks expected between first and last |
| Freshness | number of weeks behind the last completed week |
| Unusual change | distance to the median return above 15% **and** above 6 scaled median absolute deviations |
| Split or special dividend | adjusted-to-raw price ratio moves by more than 10% in one week |
| Discarded rows | invalid date, non-positive price, duplicate week (last value kept) |

- Missing weeks are never filled in. A return is computed only between two consecutive weeks.
- Unusual values are reported, not removed: a real crash can look like an error.
- The median absolute deviation is used because one extreme value inflates a standard deviation and can hide itself.
  The multiple of 6 was chosen on the demo data: at 7, a deliberate 31% drop in a volatile stock goes unnoticed;
  at 5, an ordinary week is flagged.
- Status is `insufficient` under 52 weeks, `needs review` if any check reacts, `ready` otherwise.

## 5. Incomplete data

| Situation | Behaviour |
|---|---|
| Price history missing for a holding | Analysis suspended, holding named |
| Exchange rate missing | Analysis suspended, holding and pair named |
| Period longer than the common history | Analysis suspended, limiting holding named; the period is never shortened silently |
| Requested first week missing | The analysis starts at the previous common week, at most 2 weeks earlier, and says so. In a longer gap it is suspended and the neighbouring dates are shown |
| Benchmark missing | Portfolio analysed; beta and index comparison unavailable |
| Benchmark missing at the first or last week | Same: the two returns would not cover the same dates |
| Benchmark missing in between | Comparison kept, curve interrupted, beta computed on shared weeks |
| Rebalancing week missing | Rebalancing happens at the next available week; later due dates do not move |
| Holding excluded by the user | Possible only through an explicit button; a permanent notice says the analysis is partial. The choice is not saved |
| Missing week in one holding | That week is dropped for all holdings, so every return covers the same dates |
| Return spanning several weeks | Kept in cumulative return and drawdown; left out of volatility, Sharpe, beta and correlations, which need equal intervals |
| Unusual value | Kept; volatility is also shown without the flagged weeks |
| Weights empty, negative, non-numeric or not summing to 1 | Rejected |

An indicator that cannot be computed shows the reason, never a zero.

## 6. Indicators

`r` = weekly portfolio return, `b` = weekly benchmark return, `w` = weights, `Σ` = sample covariance matrix (n - 1).

| Indicator | Formula | Minimum | Main limit |
|---|---|---|---|
| Cumulative return | final / initial - 1 | 2 levels | Depends on the start date |
| Annualized return | (1 + cumulative)^(52 / elapsed weeks) - 1 | 52 weeks | Hides the path |
| Volatility | stdev(r) × √52 | 26 returns | Symmetric, understates rare events |
| Sharpe ratio | mean(r - rf) / stdev(r) × √52 | 52 returns | Large estimation error |
| Maximum drawdown | min(level / running peak - 1) | 2 levels | Week-end values only |
| Beta | cov(r, b) / var(b) | 52 returns | Average past relationship |
| HHI, effective holdings | Σw², 1 / Σw² | none | Ignores similarity between holdings |
| Risk contribution | w × (Σw) / (wᵀΣw), sums to 100% | 52 returns | Fixed weights, past covariances |
| Diversification ratio | Σ(w × stdev) / √(wᵀΣw) | 52 returns | Fixed weights, past correlations |
| Correlation | Pearson, weekly returns | 52 returns | Linear, unstable in crises |

The minimums are project conventions, not statistical laws. The √52 scaling assumes returns that are not
autocorrelated. The margin of a single Sharpe ratio is ±1.96 standard errors, using √((1 + SR²/2) / n) on the weekly ratio,
annualized by √52 (Lo, 2002, independent and identically distributed returns). It is approximate.
The curves next to volatility, Sharpe and beta are rolling values over the last 26, 52 and 52 observations.
Zero volatility gives an undefined Sharpe ratio, beta or correlation, reported as such.

The benchmark never affects portfolio results: a test compares them with a complete, incomplete, short and absent index.

## 7. Comparing two portfolios

The portfolio and the index, or the initial portfolio and a scenario, are measured on the same weeks. Their Sharpe
ratios are therefore linked, and the error of the difference is not the error of either ratio. The project uses the
Jobson and Korkie (1981) test corrected by Memmel (2003), on weekly ratios `x` and `y`:

`error = √((2 - 2ρ + (x² + y² - 2xyρ²) / 2) / n)`, annualized by √52. The margin is 1.96 times this error.

| Verdict | Condition |
|---|---|
| Inside | The difference does not exceed its margin |
| Edge | It exceeds the margin by at most a quarter. The signal is fragile and may change with the period |
| Clear | It exceeds the margin by more than a quarter |

The quarter is a project convention. The test assumes independent, normally distributed returns, so it is approximate.
It replaces the rule used in stages 2 and 3, which compared the difference with the larger of the two individual margins.

## 8. Scenario lab

**Historical simulation.** Weights change; holdings, weeks, currency and rebalancing stay the same. The comparison is
exact on the data, but choosing weights that worked in the past says nothing about the future.

- Moving a border passes weight between two neighbours. Typing a weight keeps the proportions of the others.
- Value moved is half the sum of absolute weight changes.
- Worst intervals: the worst 4, 13 and 26-week returns of the index over the period, then both portfolios on the same
  dates. Without a complete index, the initial portfolio is the guide. Intervals must have exactly that length.

**Conditional projection.** If a shock happened at once and past relationships held:

`change of a holding = max(-100%, (1 + beta × market shock + own shock) × (1 + currency shock) - 1)`

- The portfolio effect is the weighted sum. The currency shock only applies to holdings quoted outside the analysis currency.
- The margin is `1.96 × standard error of beta × |market shock|`. It covers uncertainty about beta only, not events
  specific to a holding.
- Limits: beta is linear and measured in ordinary times; a holding shock does not spread; beta measured in the analysis
  currency already contains part of the currency effect, so combining market and currency shocks counts some of it twice.
- Accepted range: market -50% to +30%, holding -90% to +90%, currencies -30% to +30%.

## 9. Decision rules

Rules are in `src/analytics/observations.js`, thresholds in `RULES` (`src/config.js`). No model and no external service is involved.

| Rule | Shown when |
|---|---|
| Comparison with the index | The index covers the period |
| Risk above weight | Share of risk minus weight ≥ 5 points |
| Market link | R² with the index ≥ 50% |
| Current decline | Latest week ≥ 5% below the high |
| Worst fall | At least one decline |
| Volatility shift | Last 26 weeks 1.25 times above or below the whole period |
| Spread of weights | At least two holdings |
| Close pair | Highest correlation ≥ 0.70 |
| Large position | One holding ≥ 35% |
| Currency | ≥ 10% of the value quoted in another currency |
| Data | Always |

Each finding gives its figures, meaning, limit, a question and the rule. Rules that did not react are listed with their
current value. Thresholds are project conventions, not financial standards.

## 10. Exports

CSV files contain computed results, never prices. Every row states whether the data is simulated or real. Text starting
with `=`, `+`, `-` or `@` is neutralized so that a spreadsheet cannot run it as a formula. The simulation file separates
chosen weights, historical simulation, shock assumptions and projection.

## 11. Validation

- `python/validate.py` recomputes the indicators with pandas and separately written logic: beta and its error by least
  squares, risk by matrix algebra, portfolio path in 13-week blocks, Sharpe differences from the covariance matrix,
  worst intervals by shifting dates. It covers 19 scenarios on the demo data, four with weeks removed on purpose and
  three with hypothetical weights.
- `npm test` compares JavaScript with those references (relative tolerance 1e-9) and checks hand-computed and edge cases.
- Deliberate errors were injected one at a time during stages 2, 3 and 4. After the tests were strengthened, all were detected. This check is not
  part of `npm test`.

Agreement between two programs shows the formulas are applied correctly. It does not show that the assumptions
of section 2 suit every portfolio, and both programs share those assumptions.

## 12. Reproducing the results

```bash
npm test                                      # calculations and data handling
pip install -r python/requirements.txt
python python/generate_demo.py --check        # rebuilds the demo data and compares it with the file
python python/validate.py --check             # recomputes the references and compares them with the file
```

The demo dataset uses a fixed random seed, a fixed end date and a pinned NumPy version.
