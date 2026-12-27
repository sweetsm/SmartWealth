// Hypothèses du projet, justifiées dans docs/METHODOLOGY.md
export const ASSUMPTIONS = Object.freeze({
    periodsPerYear: 52,
    weighting: 'current-market-value',
    rebalanceEveryWeeks: 13,
    transactionCosts: 0,
    baseCurrencies: ['USD', 'CAD'],
    riskFreeAnnual: { demo: 0.03, live: null }
});

// Nombre minimal de rendements hebdomadaires. En dessous, l'indicateur n'est pas affiché.
export const MINIMUM = Object.freeze({
    volatility: 26,
    correlation: 52,
    sharpe: 52,
    beta: 52,
    annualizedWeeks: 52
});

export const PERIODS = Object.freeze([26, 52, 156, 260]);
// Si la semaine de début manque, on recule d'au plus deux semaines, et l'écart est affiché.
export const START_TOLERANCE_WEEKS = 2;
export const ROLLING = Object.freeze({ volatility: 26, sharpe: 52, beta: 52 });
// Seuils des règles d'observation. Ce sont des conventions du projet, affichées avec chaque constat.
export const RULES = Object.freeze({
    riskOverWeight: 0.05,
    largestWeight: 0.35,
    closePair: 0.7,
    foreignCurrency: 0.1,
    volatilityShift: 1.25,
    currentDecline: 0.05,
    marketExplained: 0.5
});
export const STRESS = Object.freeze({
    market: { min: -0.5, max: 0.3 },
    own: { min: -0.9, max: 0.9 },
    currency: { min: -0.3, max: 0.3 },
    windows: [4, 13, 26]
});
export const RISK_FREE_RANGE = Object.freeze({ min: -0.05, max: 0.25 });

export const HISTORY_WEEKS = 270;

export const API = Object.freeze({
    url: 'https://www.alphavantage.co/query',
    minIntervalMs: 1500,
    timeoutMs: 15000,
    dailyLimit: 25,
    benchmark: 'SPY'
});

export const QUALITY = Object.freeze({
    minWeeks: 52,
    outlierFloor: 0.15,
    outlierMads: 6,
    corporateActionJump: 0.1
});
