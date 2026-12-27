import { stress } from '../scenario/stress.js';

// Tableaux exportés. Chaque ligne porte la nature des données : un fichier séparé du reste ne peut pas passer pour réel.
// Aucun cours n'est exporté, seulement des résultats calculés.
const PORTFOLIO_KEYS = ['cumulative', 'annualized', 'volatility', 'sharpe', 'drawdown'];

export function indicatorTable({ result, nature, x, a }) {
    const row = (name, mine, other) => [name, mine?.value ?? null, other?.value ?? null, mine?.value === null ? a.reasons[mine.reason](mine) : '', nature];
    return {
        headers: [x.indicator, x.portfolio, result.benchmark, x.reason, x.nature],
        rows: [
            ...PORTFOLIO_KEYS.map(key => row(a.metrics[key][0], result.portfolio[key], result.reference?.[key])),
            [x.sharpeError, result.portfolio.sharpe.standardError ?? null, result.reference?.sharpe.standardError ?? null, '', nature],
            row(a.metrics.excess[0], result.relative.excess),
            row(a.metrics.beta[0], result.relative.beta),
            row(x.sharpeGap, result.relative.sharpeGap),
            [x.sharpeGapError, result.relative.sharpeGap.standardError ?? null, null, '', nature],
            [a.metrics.effective[0], result.concentration.effectiveHoldings, null, '', nature],
            [x.hhi, result.concentration.hhi, null, '', nature],
            row(a.metrics.diversification[0], result.diversification),
            [x.first, result.first, result.first, '', nature],
            [x.last, result.last, result.last, '', nature],
            [x.observations, result.observations, null, '', nature],
            [x.base, result.base, result.base, '', nature],
            [x.riskFree, result.riskFree, result.riskFree, '', nature]
        ]
    };
}

export function holdingTable({ result, nature, x }) {
    return {
        headers: [x.symbol, x.currency, `${x.value} (${result.base})`, x.weight, x.riskShare, x.volatility, x.annualized, x.beta, ...result.holdings.map(h => `${x.correlation} ${h.symbol}`), x.nature],
        rows: result.holdings.map((h, i) => [
            h.symbol, h.currency, h.value, h.weight, h.riskShare.value, h.volatility.value, h.annualized.value, result.relative.betas[i].value,
            ...result.holdings.map((_, j) => result.correlation?.[i][j] ?? null), nature
        ])
    };
}

export function weeklyTable({ result, comparison, nature, x }) {
    const scenario = comparison?.changed ? comparison.scenario : null;
    return {
        headers: [x.week, x.portfolioIndex, `${result.benchmark} (${x.base100})`, x.decline, ...(scenario ? [x.scenarioIndex, x.scenarioDecline] : []), x.nature],
        rows: result.weeks.map((week, i) => [
            week, result.path[i] * 100, result.referencePath?.[i] == null ? null : result.referencePath[i] * 100, result.series.depth[i],
            ...(scenario ? [scenario.path[i] * 100, scenario.series.depth[i]] : []), nature
        ])
    };
}

// Trois familles séparées dans une colonne : poids choisis, simulation historique, projection.
export function simulationTable({ comparison, shock, replays, nature, x, a, metricName }) {
    const { initial, scenario, rows, gap } = comparison;
    const line = (kind, name, from, to) => [kind, name, from, to, from === null || to === null ? null : to - from, nature];
    const [before, after] = [stress(initial, shock), stress(scenario, shock)];
    return {
        headers: [x.kind, x.item, x.initial, x.scenario, x.difference, x.nature],
        rows: [
            ...initial.holdings.map((h, i) => line(x.kinds.weight, h.symbol, h.weight, scenario.holdings[i].weight)),
            ...rows.map(r => line(x.kinds.history, metricName(r.key), r.from.value, r.to.value)),
            [x.kinds.history, x.sharpeGapError, null, null, gap.standardError ?? null, nature],
            ...initial.holdings.map((h, i) => line(x.kinds.history, `${x.riskShare} ${h.symbol}`, h.riskShare.value, scenario.holdings[i].riskShare.value)),
            ...replays.filter(Boolean).map(r => line(x.kinds.history, x.replay(r.span, r.start, r.end), r.initial, r.scenario)),
            [x.kinds.assumption, x.shockMarket, shock.market, shock.market, null, nature],
            [x.kinds.assumption, x.shockOwn(shock.symbol ?? a.lab.none), shock.symbol ? shock.own : 0, shock.symbol ? shock.own : 0, null, nature],
            [x.kinds.assumption, x.shockCurrency, shock.currency, shock.currency, null, nature],
            line(x.kinds.projection, x.shockResult, before.value, after.value),
            [x.kinds.projection, x.shockMargin, before.margin ?? null, after.margin ?? null, null, nature]
        ]
    };
}
