import { ASSUMPTIONS, MINIMUM } from '../config.js';
import { ZERO, correlation, covariance, deviation, mean } from './stats.js';

const YEAR = ASSUMPTIONS.periodsPerYear;

// Un indicateur a une valeur, ou une raison de ne pas en avoir. Jamais un zéro par défaut.
export const known = (value, extra = {}) => ({ value, reason: null, ...extra });
export const unknown = (reason, extra = {}) => ({ value: null, reason, ...extra });
const tooShort = (needed, available) => unknown('INSUFFICIENT_HISTORY', { needed, available });

export function cumulativeReturn(path) {
    return known(path.at(-1) / path[0] - 1);
}

export function annualizedReturn(path, weeks) {
    if (weeks < MINIMUM.annualizedWeeks) return tooShort(MINIMUM.annualizedWeeks, weeks);
    return known((path.at(-1) / path[0]) ** (YEAR / weeks) - 1);
}

export function volatility(returns) {
    if (returns.length < MINIMUM.volatility) return tooShort(MINIMUM.volatility, returns.length);
    return known(deviation(returns) * Math.sqrt(YEAR));
}

export function weeklyRate(annual) {
    return (1 + annual) ** (1 / YEAR) - 1;
}

// Erreur type : approximation de Lo (2002), qui suppose des rendements indépendants.
export function sharpeRatio(returns, riskFreeAnnual) {
    if (riskFreeAnnual === null) return unknown('RISK_FREE_MISSING');
    if (returns.length < MINIMUM.sharpe) return tooShort(MINIMUM.sharpe, returns.length);
    const sd = deviation(returns);
    if (!(sd > ZERO)) return unknown('ZERO_VOLATILITY');
    const weekly = (mean(returns) - weeklyRate(riskFreeAnnual)) / sd;
    const error = Math.sqrt((1 + weekly ** 2 / 2) / returns.length);
    return known(weekly * Math.sqrt(YEAR), { standardError: error * Math.sqrt(YEAR) });
}

export function maxDrawdown(path, weeks) {
    let peak = 0;
    let worst = { value: 0, peak: 0, trough: 0 };
    path.forEach((value, i) => {
        if (value > path[peak]) peak = i;
        const drop = value / path[peak] - 1;
        if (drop < worst.value) worst = { value: drop, peak, trough: i };
    });
    if (worst.value === 0) return known(0, { peak: null, trough: null, recovery: null });
    const back = path.findIndex((value, i) => i > worst.trough && value >= path[worst.peak]);
    return known(worst.value, {
        peak: weeks[worst.peak],
        trough: weeks[worst.trough],
        recovery: back === -1 ? null : weeks[back]
    });
}

// Écart au plus haut précédent, semaine par semaine.
export function drawdownSeries(path) {
    let peak = -Infinity;
    return path.map(value => {
        peak = Math.max(peak, value);
        return value / peak - 1;
    });
}

export function beta(returns, benchmarkReturns) {
    if (returns.length < MINIMUM.beta) return tooShort(MINIMUM.beta, returns.length);
    const variance = covariance(benchmarkReturns, benchmarkReturns);
    if (!(Math.sqrt(variance) > ZERO)) return unknown('ZERO_VOLATILITY');
    const slope = covariance(returns, benchmarkReturns) / variance;
    const n = returns.length;
    // Variance laissée de côté par la droite, puis erreur type de la pente (moindres carrés).
    const own = covariance(returns, returns);
    const residual = Math.max(0, (own - slope * slope * variance) * (n - 1));
    return known(slope, {
        standardError: Math.sqrt(residual / (n - 2) / (variance * (n - 1))),
        explained: own > ZERO ** 2 ? 1 - residual / (own * (n - 1)) : null
    });
}

// Écart entre deux ratios de Sharpe mesurés sur les mêmes semaines. Les deux séries étant liées, l'erreur de l'écart
// n'est pas celle de chaque ratio : test de Jobson et Korkie (1981), corrigé par Memmel (2003).
export function sharpeGap(a, b, riskFreeAnnual) {
    const [first, second] = [sharpeRatio(a, riskFreeAnnual), sharpeRatio(b, riskFreeAnnual)];
    const missing = [first, second].find(s => s.value === null);
    if (missing) return missing;
    const [x, y] = [first.value, second.value].map(v => v / Math.sqrt(YEAR));
    const rho = correlation(a, b);
    const variance = (2 - 2 * rho + (x * x + y * y - 2 * x * y * rho * rho) / 2) / a.length;
    return known(first.value - second.value, { standardError: Math.sqrt(Math.max(0, variance) * YEAR) });
}

export function concentration(weights) {
    const hhi = weights.reduce((total, w) => total + w * w, 0);
    return { hhi, effectiveHoldings: 1 / hhi, largest: Math.max(...weights) };
}
