import { ASSUMPTIONS, MINIMUM, RISK_FREE_RANGE, ROLLING, START_TOLERANCE_WEEKS } from '../config.js';
import { addWeeks, weeksBetween } from '../data/calendar.js';
import { outliers } from '../quality/checks.js';
import {
    annualizedReturn, beta, concentration, cumulativeReturn, drawdownSeries, known, maxDrawdown, sharpeGap, sharpeRatio, unknown, volatility
} from './metrics.js';
import { commonWeeks, convertedLevels, periodLengths, periodReturns } from './panel.js';
import { riskContributions, simulate, validateWeights, weightsFromValues } from './portfolio.js';
import { rollingBeta, rollingSharpe, rollingVolatility } from './rolling.js';
import { correlation, covariance, deviation } from './stats.js';

const blocked = (reasons, extra = {}) => ({ status: 'blocked', reasons, ...extra });
const YEAR = ASSUMPTIONS.periodsPerYear;

export function validRiskFree(rate) {
    return rate === null || (Number.isFinite(rate) && rate >= RISK_FREE_RANGE.min && rate <= RISK_FREE_RANGE.max);
}

function describe(path, weeks, oneWeek, riskFree) {
    const span = weeksBetween(weeks[0], weeks.at(-1));
    return {
        cumulative: cumulativeReturn(path),
        annualized: annualizedReturn(path, span),
        volatility: volatility(oneWeek),
        sharpe: sharpeRatio(oneWeek, riskFree),
        drawdown: maxDrawdown(path, weeks)
    };
}

// Comparaison à l'indice, sur les dates du portefeuille. L'indice doit couvrir le début et la fin de la période :
// sinon les deux rendements ne porteraient pas sur la même durée. Une semaine manquante au milieu est tolérée.
function compare({ index, fxFor, base, weeks, path, oneWeekDates, oneWeek, oneWeekAssets, riskFree, portfolio }) {
    const without = (reason, extra) => ({
        result: { reference: null, referencePath: null, relative: { excess: unknown(reason, extra), beta: unknown(reason, extra), sharpeGap: unknown(reason, extra), betas: oneWeekAssets.map(() => unknown(reason, extra)) } },
        series: { beta: [], excess: [], referenceDepth: null }
    });
    if (!index || (index.currency !== base && !fxFor(index))) return without('BENCHMARK_MISSING');

    const levels = convertedLevels(index, fxFor(index));
    if (!levels.has(weeks[0]) || !levels.has(weeks.at(-1))) return without('BENCHMARK_INCOMPLETE', { first: weeks[0], last: weeks.at(-1) });

    const own = weeks.filter(w => levels.has(w));
    const ownPath = own.map(w => levels.get(w) / levels.get(weeks[0]));
    const ownLengths = periodLengths(own);
    const indexReturns = new Map(periodReturns(levels, own).map((r, t) => [own[t + 1], r]).filter((_, t) => ownLengths[t] === 1));
    const shared = oneWeekDates.map((week, t) => ({ week, t, mine: oneWeek[t], market: indexReturns.get(week) })).filter(x => x.market !== undefined);
    const [dates, mine, market] = ['week', 'mine', 'market'].map(name => shared.map(x => x[name]));
    const depth = new Map(drawdownSeries(ownPath).map((d, i) => [own[i], d]));
    const byWeek = new Map(own.map((w, i) => [w, ownPath[i]]));
    const reference = describe(ownPath, own, [...indexReturns.values()], riskFree);

    return {
        result: {
            reference,
            referencePath: weeks.map(w => byWeek.get(w) ?? null),
            referenceGaps: weeks.length - own.length,
            relative: { excess: known(portfolio.cumulative.value - reference.cumulative.value), beta: beta(mine, market), sharpeGap: sharpeGap(mine, market, riskFree), betas: oneWeekAssets.map(returns => beta(shared.map(x => returns[x.t]), market)) }
        },
        series: {
            beta: rollingBeta(dates, mine, market, ROLLING.beta),
            excess: weeks.flatMap((week, i) => (byWeek.has(week) ? [{ week, value: path[i] - byWeek.get(week) }] : [])),
            referenceDepth: weeks.map(w => depth.get(w) ?? null)
        }
    };
}

// periodWeeks = null : tout l'historique commun. weights : poids hypothétiques, dans l'ordre des positions ;
// sans eux, ce sont les poids actuels. Les semaines étudiées restent les mêmes dans les deux cas.
export function analyzePortfolio({ positions, series, base, benchmark, periodWeeks = null, riskFree = null, weights: chosen = null }) {
    if (positions.length === 0) return blocked([{ code: 'EMPTY' }]);
    if (!validRiskFree(riskFree)) return blocked([{ code: 'INVALID_RISK_FREE' }]);

    const bySymbol = new Map(series.map(s => [s.symbol, s]));
    const fxFor = item => (item.currency === base ? null : bySymbol.get(`${item.currency}/${base}`));

    // 1. Le portefeuille doit être complet. Un titre ou un taux absent suspend l'analyse.
    const reasons = [];
    for (const { symbol } of positions) {
        const item = bySymbol.get(symbol);
        if (!item) reasons.push({ code: 'ASSET_MISSING', symbol });
        else if (item.currency !== base && !fxFor(item)) reasons.push({ code: 'FX_MISSING', symbol, pair: `${item.currency}/${base}` });
    }
    if (reasons.length > 0) return blocked(reasons);

    // 2. Mêmes semaines pour tous les titres. L'indice n'intervient pas : ses trous ne changent rien au portefeuille.
    const assets = positions.map(p => bySymbol.get(p.symbol));
    const levels = assets.map(item => convertedLevels(item, fxFor(item)));
    const everyWeek = commonWeeks(levels);
    if (everyWeek.length < 2) return blocked([{ code: 'NO_COMMON_HISTORY' }]);

    const last = everyWeek.at(-1);
    const availableWeeks = weeksBetween(everyWeek[0], last);
    const latestStart = levels.map(m => [...m.keys()].sort()[0]);
    const limitedBy = positions[latestStart.indexOf([...latestStart].sort().at(-1))].symbol;

    // 3. Période demandée, sans la raccourcir en silence.
    let weeks = everyWeek;
    let startShift = 0;
    if (periodWeeks !== null) {
        const target = addWeeks(last, -periodWeeks);
        const start = everyWeek.findLastIndex(w => w <= target);
        if (start === -1) return blocked([{ code: 'PERIOD_TOO_LONG', needed: periodWeeks, available: availableWeeks, symbol: limitedBy }], { availableWeeks });
        startShift = weeksBetween(everyWeek[start], target);
        if (startShift > START_TOLERANCE_WEEKS) {
            return blocked([{ code: 'PERIOD_START_MISSING', needed: periodWeeks, target, previous: everyWeek[start], next: everyWeek[start + 1] }], { availableWeeks });
        }
        weeks = everyWeek.slice(start);
    }

    // 4. Poids : valeur de chaque titre à la dernière semaine commune, au cours affiché.
    const values = positions.map((p, i) => {
        const point = assets[i].points.find(x => x.week === last);
        const fx = fxFor(assets[i]);
        return p.shares * point.close * (fx ? fx.points.find(x => x.week === last).close : 1);
    });
    const weights = chosen ?? weightsFromValues(values);
    const problem = weights.length === positions.length ? validateWeights(weights) : 'WRONG_LENGTH';
    if (problem) return blocked([{ code: 'INVALID_WEIGHTS', detail: problem }]);

    // 5. Rendements et simulation.
    const lengths = periodLengths(weeks);
    const single = values => values.filter((_, t) => lengths[t] === 1);
    const assetReturns = levels.map(m => periodReturns(m, weeks));
    const { path, rebalances } = simulate(weights, assetReturns, lengths, ASSUMPTIONS.rebalanceEveryWeeks);
    const returns = path.slice(1).map((v, t) => v / path[t] - 1);
    const oneWeek = single(returns);
    const oneWeekAssets = assetReturns.map(single);
    const oneWeekDates = single(weeks.slice(1));
    const observations = oneWeek.length;

    const portfolio = describe(path, weeks, oneWeek, riskFree);
    const comparison = compare({ index: bySymbol.get(benchmark), fxFor, base, weeks, path, oneWeekDates, oneWeek, oneWeekAssets, riskFree, portfolio });

    // 6. Structure du risque, à poids fixes.
    const enough = observations >= MINIMUM.correlation;
    const matrix = enough ? oneWeekAssets.map(a => oneWeekAssets.map(b => correlation(a, b))) : null;
    const covariances = oneWeekAssets.map(a => oneWeekAssets.map(b => (observations > 1 ? covariance(a, b) : 0)));
    const { variance, shares } = riskContributions(weights, covariances);
    const riskKnown = enough && shares !== null;
    const averageRisk = weights.reduce((total, w, i) => total + w * deviation(oneWeekAssets[i]), 0);
    let diversification;
    if (positions.length < 2) diversification = unknown('SINGLE_ASSET');
    else if (!enough) diversification = unknown('INSUFFICIENT_HISTORY', { needed: MINIMUM.correlation, available: observations });
    else if (shares === null) diversification = unknown('ZERO_VOLATILITY');
    else diversification = known(averageRisk / Math.sqrt(variance));

    // 7. Valeurs inhabituelles : conservées, mais leur effet est mesuré.
    const inPeriod = new Set(weeks.slice(1).filter((_, t) => lengths[t] === 1));
    const flagged = assets.flatMap(a => outliers(a.points).filter(o => inPeriod.has(o.week)).map(o => ({ symbol: a.symbol, ...o })));
    const flaggedWeeks = new Set(flagged.map(f => f.week));
    const calm = returns.filter((_, t) => lengths[t] === 1 && !flaggedWeeks.has(weeks[t + 1]));

    return {
        status: 'ok',
        base, benchmark, riskFree,
        weeks, path,
        first: weeks[0], last,
        spanWeeks: weeksBetween(weeks[0], last),
        availableWeeks, limitedBy,
        observations,
        startShift,
        gaps: lengths.filter(n => n > 1).length,
        rebalances: rebalances.map(i => weeks[i]),
        portfolio,
        ...comparison.result,
        weekly: { weeks: oneWeekDates, returns: oneWeek },
        series: {
            depth: drawdownSeries(path),
            volatility: rollingVolatility(oneWeekDates, oneWeek, ROLLING.volatility),
            sharpe: rollingSharpe(oneWeekDates, oneWeek, riskFree, ROLLING.sharpe),
            ...comparison.series
        },
        totalValue: values.reduce((a, b) => a + b, 0),
        concentration: concentration(weights),
        diversification,
        correlation: matrix,
        holdings: positions.map((p, i) => ({
            symbol: p.symbol,
            currency: assets[i].currency,
            value: values[i],
            weight: weights[i],
            path: weeks.map(w => levels[i].get(w) / levels[i].get(weeks[0])),
            annualized: annualizedReturn([levels[i].get(weeks[0]), levels[i].get(last)], weeksBetween(weeks[0], last)),
            volatility: volatility(oneWeekAssets[i]),
            riskShare: riskKnown ? known(shares[i]) : unknown(enough ? 'ZERO_VOLATILITY' : 'INSUFFICIENT_HISTORY', { needed: MINIMUM.correlation, available: observations })
        })),
        flagged,
        volatilityWithoutFlagged: flagged.length > 0 ? volatility(calm) : null
    };
}
