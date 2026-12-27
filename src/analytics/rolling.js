import { ASSUMPTIONS } from '../config.js';
import { weeklyRate } from './metrics.js';
import { ZERO, covariance, deviation, mean } from './stats.js';

const ROOT_YEAR = Math.sqrt(ASSUMPTIONS.periodsPerYear);

// Indicateur recalculé sur les dernières `size` observations. Pas de valeur tant que la fenêtre n'est pas pleine.
function rolling(weeks, size, compute) {
    const points = [];
    for (let end = size; end <= weeks.length; end++) {
        const value = compute(end - size, end);
        if (value !== null) points.push({ week: weeks[end - 1], value });
    }
    return points;
}

export function rollingVolatility(weeks, returns, size) {
    return rolling(weeks, size, (a, b) => deviation(returns.slice(a, b)) * ROOT_YEAR);
}

export function rollingSharpe(weeks, returns, riskFreeAnnual, size) {
    if (riskFreeAnnual === null) return [];
    const rate = weeklyRate(riskFreeAnnual);
    return rolling(weeks, size, (a, b) => {
        const window = returns.slice(a, b);
        const sd = deviation(window);
        return sd > ZERO ? (mean(window) - rate) / sd * ROOT_YEAR : null;
    });
}

export function rollingBeta(weeks, returns, reference, size) {
    return rolling(weeks, size, (a, b) => {
        const market = reference.slice(a, b);
        const variance = covariance(market, market);
        return Math.sqrt(variance) > ZERO ? covariance(returns.slice(a, b), market) / variance : null;
    });
}
