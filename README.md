# SmartWealth

**Portfolio analytics and decision support, in the browser.**
SmartWealth turns weekly prices into checked data, explained indicators, testable scenarios and findings a person can act on or challenge.

[**Open the live demo**](https://sweetsm.github.io/SmartWealth/?lang=en) · no account, no API key, simulated data

![SmartWealth overview: simulated three-year return and portfolio fingerprint](docs/screenshots/overview.png)

## The question behind the project

A portfolio dashboard usually shows how much was gained. It rarely says whether the data is complete, where the risk comes
from, or whether a difference with the market means anything. SmartWealth follows the full path from data to decision:

| Step | Question | In the application |
|---|---|---|
| **Data** | Can I trust these numbers? | Coverage, freshness, gaps, unusual changes and splits, series by series |
| **Metrics** | What happened, and at what risk? | Return, volatility, Sharpe ratio, drawdown, beta, concentration, correlation |
| **Insight** | What stands out? | Eleven explicit rules, each with figures, meaning, limit and evidence |
| **Decision** | What if? | Hypothetical weights and market shocks, compared with the current portfolio |
| **Sharing** | How do I pass it on? | Printable report and four CSV files that state their data source |

## Features

**Financial analytics**
- Performance and drawdown against a benchmark, in USD or CAD, over 6 months to 5 years
- Risk contribution of each holding, risk and return map, correlation matrix, effective number of holdings
- Every indicator comes with its formula, use and limit, and the Sharpe ratio with its margin of error

**Business intelligence**
- Data quality section with the source, coverage and status of each series
- Linked charts: following one holding highlights it everywhere
- Tidy CSV exports for Excel, Power BI or Python, in French or English format

**Decision support**
- *Scenario lab*: pull the borders between holdings, or the market itself, and compare two portfolios
- *Decision summary*: findings produced by fixed, tested rules. No AI service, no buy or sell advice
- Historical simulations and conditional projections are always shown separately

**Interface**: French and English, light and dark, 320 px to wide screens, keyboard operable.

| Scenario lab | Decision summary |
|---|---|
| ![Two portfolio fingerprints and the weave between their weights](docs/screenshots/scenario-lab.png) | ![Findings with figures, meaning and limit](docs/screenshots/decision-summary.png) |
| **Market shock** | **Performance, following one holding** |
| ![Projected effect of a market shock with its margin](docs/screenshots/market-shock.png) | ![Performance and drawdown chart](docs/screenshots/performance.png) |

![Three mobile screens](docs/screenshots/mobile.png)

![Three pages of the printable report](docs/screenshots/report.png)

### The portfolio fingerprint

The signature chart borrows from guilloche, the engraved line patterns that protect banknotes and share certificates.
Every visual property is a computed result: the angle of a petal is the weight of a holding, its **area** is its share of
risk, the ripple is its volatility, and the central threads are correlations.

## Architecture

```mermaid
flowchart LR
    subgraph Sources
        A[data/demo.json<br>simulated in Python]
        B[Alpha Vantage API<br>user's own key]
    end
    A --> C[src/data<br>fetch, parse, cache]
    B --> C
    C --> D[src/quality<br>checks]
    C --> E[src/analytics<br>indicators and rules]
    E --> F[src/scenario<br>weights and shocks]
    E --> G[src/ui and src/charts<br>page and SVG charts]
    D --> G
    F --> G
    E --> H[src/report and src/export<br>PDF and CSV]
    F --> H
    P[python/validate.py<br>independent pandas version] -. reference values .-> T[tests/]
    T -. checks .-> E
    T -. checks .-> F
```

- **Static site, no backend.** The user's API key stays in the browser, so no secret is hosted.
- **Plain JavaScript modules, SVG and CSS.** No framework, chart library, build step or runtime dependency.
- **Calculation is separate from display.** `src/analytics` and `src/scenario` never touch the page, so they run in tests.
- **Python is an auditor, not a backend.** It generates the demo data and recomputes the results separately.

## Methodology in brief

| Topic | Choice |
|---|---|
| Returns | Weekly, dividends reinvested, converted to one currency *before* computing returns |
| Portfolio | Current weights, rebalanced every 13 weeks, before costs and taxes |
| Volatility | Sample standard deviation × √52 |
| Sharpe ratio | Weekly excess return, with standard error (Lo, 2002) |
| Comparing two Sharpe ratios | Jobson-Korkie test corrected by Memmel (2003) |
| Risk contribution | w × (Σw) / (wᵀΣw), adds up to 100% |
| Market shock | Beta × shock, with the margin due to beta. A projection, not a forecast |
| Missing price or rate | **The analysis is suspended.** It is never computed silently on part of the portfolio |

Full details: [methodology](docs/METHODOLOGY.md), [data sources](docs/DATA_SOURCES.md), [design choices](docs/DESIGN.md).

## Verification

| Check | Result |
|---|---|
| Automated tests (`npm test`) | 147 passed |
| JavaScript against an independent pandas computation | 19 scenarios, relative tolerance 1e-9 |
| Demo data regenerated from its seed | Identical file |

The interface was also tested in Chromium and WebKitGTK: interactions, exports, errors, widths from 320 to 1920 px, both
languages and themes, and automated accessibility rules (axe, WCAG 2.2 AA). These browser checks are not part of the repository.

## Security and privacy

- No key in the code. Tests reject any file that looks like it contains one.
- The user's key is kept for the session by default. Saving it on the device requires a choice and shows a warning.
- A content security policy limits connections to the site itself and Alpha Vantage. Fonts are hosted locally.
- Positions stay in the browser. Real prices are never redistributed or exported.

## Run it locally

```bash
git clone https://github.com/sweetsm/SmartWealth.git
cd SmartWealth
npm start                                   # http://localhost:8000, needs Python 3
npm test                                    # tested with Node.js 22

pip install -r python/requirements.txt
npm run validate                            # recomputes the reference values with pandas
python python/generate_demo.py --check      # rebuilds the demo data and compares it
```

To analyze real holdings, choose *Live data* and enter your own free [Alpha Vantage](https://www.alphavantage.co/support/#api-key) key.

## Limits

- The analysis replays **today's weights** on past prices. It is not the return actually earned, since purchase dates are not recorded.
- Holdings that rose now weigh more, which flatters the past.
- Betas and correlations change, especially in a crisis. The shock margin does not cover events specific to one holding.
- Alpha Vantage's free plan allows 25 requests a day. US and Toronto listings only.
- Thresholds in the decision rules are project conventions, not financial standards.

## Project structure

```text
data/        simulated demo dataset
docs/        methodology, data sources, design, screenshots
python/      demo generator and independent validation
src/         data, quality, analytics, scenario, charts, ui, export, report
styles/      one CSS layer per file
tests/       unit tests, edge cases, reference values
```

Code comments and test names are in French.

---

Educational project by **Marwa Houmayed**. Not financial advice.
Fonts: Bodoni Moda and Hanken Grotesk, SIL Open Font License.
