import { analyzePortfolio } from '../analytics/analyze.js';
import { known, sharpeGap } from '../analytics/metrics.js';
import { sameWeights, turnover } from './weights.js';

export const COMPARED = Object.freeze(['cumulative', 'annualized', 'volatility', 'sharpe', 'drawdown', 'beta', 'effective', 'largest', 'diversification']);

const read = (result, key) => ({
    beta: () => result.relative.beta,
    effective: () => known(result.concentration.effectiveHoldings),
    largest: () => known(result.concentration.largest),
    diversification: () => result.diversification
}[key]?.() ?? result.portfolio[key]);

// Même période, mêmes titres, mêmes données : seuls les poids changent.
export function compareWeights(input, initial, weights) {
    const scenario = analyzePortfolio({ ...input, weights });
    if (scenario.status !== 'ok') return scenario;
    const before = initial.holdings.map(h => h.weight);
    return {
        status: 'ok', initial, scenario, weights,
        changed: !sameWeights(before, weights),
        turnover: turnover(before, weights),
        rows: COMPARED.map(key => {
            const [from, to] = [read(initial, key), read(scenario, key)];
            return { key, from, to, change: from.value === null || to.value === null ? null : to.value - from.value };
        }),
        gap: sharpeGap(scenario.weekly.returns, initial.weekly.returns, input.riskFree)
    };
}
