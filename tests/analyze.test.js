import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { analyzePortfolio } from '../src/analytics/analyze.js';
import { addWeeks } from '../src/data/calendar.js';
import { createDemoSource } from '../src/data/demoSource.js';
import { loadPortfolioData } from '../src/data/loadPortfolioData.js';
import { compareWeights } from '../src/scenario/compare.js';
import { stress, worstWindow } from '../src/scenario/stress.js';
import { fromReturns, near, repeat } from './helpers.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const demo = createDemoSource(read('../data/demo.json'));
const hold = (...symbols) => symbols.map(symbol => ({ symbol, shares: 1, buyPrice: null }));
const A = repeat([0.02, -0.01, 0.005], 80);
const B = repeat([-0.01, 0.015], 80);
const INDEX = fromReturns('IDX', repeat([0.01, -0.005], 80), { kind: 'benchmark' });
const run = (positions, series, more = {}) => analyzePortfolio({ positions, series, base: 'USD', benchmark: 'IDX', riskFree: 0.02, ...more });
const codes = result => result.reasons.map(r => r.code);

// --- Contrôle indépendant ---

for (const scenario of read('./reference.json')) {
    test(`identique à Python : ${scenario.name}`, async () => {
        const positions = Object.entries(scenario.shares).map(([symbol, shares]) => ({ symbol, shares, buyPrice: null }));
        const { series, errors } = await loadPortfolioData(demo, positions.map(p => p.symbol), scenario.base);
        assert.equal(errors.length, 0);
        for (const s of series) {
            const gone = scenario.drop?.[s.symbol] ?? [];
            const from = scenario.dropBefore?.[s.symbol] ?? '';
            s.points = s.points.filter(p => !gone.includes(p.week) && p.week >= from);
        }
        const result = analyzePortfolio({ positions, series, base: scenario.base, benchmark: demo.benchmark, periodWeeks: scenario.weeks, riskFree: scenario.rf, weights: scenario.weights ?? null });
        assert.equal(result.status, 'ok');

        const expected = scenario.expected;
        const same = (actual, wanted, label) => {
            if (wanted === null) assert.equal(actual, null, label);
            else assert.ok(near(actual, wanted), `${label} : ${actual} au lieu de ${wanted}`);
        };
        assert.deepEqual([result.first, result.last, result.spanWeeks, result.observations], [expected.first, expected.last, expected.span, expected.observations]);
        same(result.totalValue, expected.totalValue, 'valeur totale');
        same(result.concentration.hhi, expected.hhi, 'HHI');
        same(result.relative.beta.value, expected.beta, 'bêta');
        if (expected.betaError !== undefined) {
            same(result.relative.beta.standardError, expected.betaError, 'erreur du bêta');
            same(result.relative.beta.explained, expected.explained, 'part expliquée');
            same(result.relative.sharpeGap.value, expected.gap.value, 'écart de Sharpe');
            same(result.relative.sharpeGap.standardError, expected.gap.error, 'erreur de l’écart');
            same(stress(result, { market: -0.2, symbol: null, own: 0, currency: -0.1 }).value, expected.shock, 'choc');
        }
        if (expected.worst) {
            for (const [span, wanted] of Object.entries(expected.worst)) {
                const window = worstWindow(result.weeks, result.path, Number(span));
                assert.equal(window?.start ?? null, wanted?.start ?? null, `pire intervalle ${span}`);
                if (wanted) same(window.value, wanted.value, `pire intervalle ${span}`);
            }
        }
        if (scenario.weights) {
            const input = { positions, series, base: scenario.base, benchmark: demo.benchmark, periodWeeks: scenario.weeks, riskFree: scenario.rf };
            const comparison = compareWeights(input, analyzePortfolio(input), scenario.weights);
            same(comparison.gap.value, expected.scenarioGap.value, 'écart entre scénarios');
            same(comparison.gap.standardError, expected.scenarioGap.error, 'erreur entre scénarios');
            same(comparison.turnover, expected.turnover, 'valeur déplacée');
        }
        same(result.diversification.value, expected.diversification, 'diversification');
        [0, -1].forEach((i, k) => same(result.series.volatility.at(i).value, expected.rollingVolatility[k], 'volatilité glissante'));
        for (const side of ['portfolio', 'reference']) {
            if (expected[side] === null) { assert.equal(result[side], null); continue; }
            for (const name of ['cumulative', 'annualized', 'volatility', 'sharpe', 'drawdown']) {
                same(result[side][name].value, expected[side][name], `${side} ${name}`);
            }
            assert.deepEqual([result[side].drawdown.peak, result[side].drawdown.trough], [expected[side].peak, expected[side].trough]);
        }
        result.holdings.forEach((h, i) => {
            same(h.annualized.value, expected.assetReturns[i], `rendement ${h.symbol}`);
            same(h.weight, expected.weights[i], `poids ${h.symbol}`);
            same(h.riskShare.value, expected.riskShares?.[i] ?? null, `risque ${h.symbol}`);
        });
        if (expected.correlation === null) assert.equal(result.correlation, null);
        else expected.correlation.flat().forEach((value, i) => same(result.correlation.flat()[i], value, 'corrélation'));
    });
}

// --- Portefeuille incomplet ---

test('un titre manquant suspend toute l’analyse', () => {
    const result = run(hold('A', 'B'), [fromReturns('A', A), INDEX]);
    assert.equal(result.status, 'blocked');
    assert.deepEqual(result.reasons, [{ code: 'ASSET_MISSING', symbol: 'B' }]);
    assert.equal('portfolio' in result, false);
});

test('un taux de change manquant suspend toute l’analyse', () => {
    const result = run(hold('A', 'C'), [fromReturns('A', A), fromReturns('C', B, { currency: 'CAD' }), INDEX]);
    assert.deepEqual(result.reasons, [{ code: 'FX_MISSING', symbol: 'C', pair: 'CAD/USD' }]);
});

test('toutes les causes sont listées, pas seulement la première', () => {
    const result = run(hold('X', 'C', 'Y'), [fromReturns('C', B, { currency: 'CAD' }), INDEX]);
    assert.deepEqual(codes(result), ['ASSET_MISSING', 'FX_MISSING', 'ASSET_MISSING']);
});

test('un indice manquant retire seulement les comparaisons', () => {
    const result = run(hold('A', 'B'), [fromReturns('A', A), fromReturns('B', B)]);
    assert.equal(result.status, 'ok');
    assert.equal(result.reference, null);
    assert.equal(result.relative.beta.reason, 'BENCHMARK_MISSING');
    assert.notEqual(result.portfolio.volatility.value, null);
});

// --- Historique ---

test('une période plus longue que l’historique est refusée, jamais raccourcie', () => {
    const series = [fromReturns('A', A), fromReturns('B', B.slice(0, 30), { start: '2024-12-20' }), INDEX];
    const result = run(hold('A', 'B'), series, { periodWeeks: 52 });
    assert.deepEqual(codes(result), ['PERIOD_TOO_LONG']);
    assert.equal(result.reasons[0].symbol, 'B');
    assert.equal(result.reasons[0].available, 30);
});

test('historique court : seuls les indicateurs fiables sont affichés', () => {
    const cut = s => ({ ...s, points: s.points.slice(-31) });
    const result = run(hold('A', 'B'), [fromReturns('A', A), fromReturns('B', B), INDEX].map(cut));
    assert.equal(result.observations, 30);
    assert.notEqual(result.portfolio.cumulative.value, null);
    assert.notEqual(result.portfolio.volatility.value, null);
    assert.equal(result.portfolio.annualized.reason, 'INSUFFICIENT_HISTORY');
    assert.equal(result.portfolio.sharpe.reason, 'INSUFFICIENT_HISTORY');
    assert.equal(result.correlation, null);
    assert.equal(result.holdings[0].riskShare.reason, 'INSUFFICIENT_HISTORY');
});

test('aucune semaine commune : analyse suspendue', () => {
    const result = run(hold('A', 'B'), [fromReturns('A', A.slice(0, 10)), fromReturns('B', B.slice(0, 10), { start: '2025-06-06' })]);
    assert.deepEqual(codes(result), ['NO_COMMON_HISTORY']);
    assert.deepEqual(codes(run([], [])), ['EMPTY']);
});

test('une semaine manquante ne fausse pas la performance', () => {
    const full = fromReturns('A', A);
    const holed = { ...full, points: full.points.filter((_, i) => i !== 40 && i !== 41) };
    const [complete, partial] = [full, holed].map(s => run(hold('A'), [s, INDEX]));
    assert.ok(near(partial.portfolio.cumulative.value, complete.portfolio.cumulative.value));
    assert.equal(partial.gaps, 1);
    assert.equal(partial.observations, complete.observations - 3);
});

// --- Semaines manquantes au début, dans l'indice, aux échéances ---

const without = (series, ...weeks) => ({ ...series, points: series.points.filter(p => !weeks.includes(p.week)) });
const at = (series, fromEnd) => series.points.at(-1 - fromEnd).week;

test('début manquant : recul d’une semaine, jamais silencieux', () => {
    const a = fromReturns('A', A);
    const result = run(hold('A'), [without(a, at(a, 52)), INDEX], { periodWeeks: 52 });
    assert.equal(result.startShift, 1);
    assert.equal(result.first, at(a, 53));
    assert.equal(result.spanWeeks, 53);
    assert.equal(run(hold('A'), [a, INDEX], { periodWeeks: 52 }).startShift, 0);
});

test('début dans un trou de plusieurs semaines : analyse suspendue avec les dates voisines', () => {
    const a = fromReturns('A', A);
    const hole = Array.from({ length: 10 }, (_, i) => at(a, 49 + i));
    const result = run(hold('A'), [without(a, ...hole), INDEX], { periodWeeks: 52 });
    assert.deepEqual(result.reasons, [{ code: 'PERIOD_START_MISSING', needed: 52, target: at(a, 52), previous: at(a, 59), next: at(a, 48) }]);
    assert.equal(run(hold('A'), [without(a, at(a, 52), at(a, 53)), INDEX], { periodWeeks: 52 }).startShift, 2);
    assert.deepEqual(codes(run(hold('A'), [without(a, at(a, 52), at(a, 53), at(a, 54)), INDEX], { periodWeeks: 52 })), ['PERIOD_START_MISSING']);
});

test('l’indice ne change jamais les résultats du portefeuille', () => {
    const series = [fromReturns('A', A), fromReturns('B', B)];
    const alone = run(hold('A', 'B'), series, { periodWeeks: 60 });
    const variants = [INDEX, without(INDEX, at(INDEX, 20), at(INDEX, 21)), { ...INDEX, points: INDEX.points.slice(-30) }, { ...INDEX, points: INDEX.points.slice(0, -5) }];
    for (const index of variants) {
        const result = run(hold('A', 'B'), [...series, index], { periodWeeks: 60 });
        for (const part of ['portfolio', 'weeks', 'path', 'holdings', 'correlation', 'rebalances']) assert.deepEqual(result[part], alone[part], part);
    }
});

test('indice qui ne couvre pas la période : comparaison retirée, raison donnée', () => {
    const a = fromReturns('A', A);
    for (const points of [INDEX.points.slice(-30), INDEX.points.slice(0, -1)]) {
        const result = run(hold('A'), [a, { ...INDEX, points }], { periodWeeks: 60 });
        assert.equal(result.reference, null);
        assert.equal(result.relative.excess.reason, 'BENCHMARK_INCOMPLETE');
        assert.equal(result.relative.beta.reason, 'BENCHMARK_INCOMPLETE');
    }
});

test('indice troué au milieu : même rendement, point absent de la courbe', () => {
    const a = fromReturns('A', A);
    const full = run(hold('A'), [a, INDEX]);
    const holed = run(hold('A'), [a, without(INDEX, at(INDEX, 20))]);
    assert.ok(near(holed.reference.cumulative.value, full.reference.cumulative.value));
    assert.equal(holed.referencePath.at(-21), null);
    assert.equal(holed.referenceGaps, 1);
});

test('rééquilibrage : une échéance manquante ne décale pas les suivantes', () => {
    const a = fromReturns('A', A);
    const start = a.points[0].week;
    const due = n => addWeeks(start, n);
    const all = run(hold('A', 'B'), [a, fromReturns('B', B)]).rebalances;
    assert.deepEqual(all, [13, 26, 39, 52, 65, 78].map(due));
    const late = run(hold('A', 'B'), [without(a, due(13), due(39), due(40)), fromReturns('B', B)]).rebalances;
    assert.deepEqual(late, [14, 26, 41, 52, 65, 78].map(due));
});

// --- Cas limites ---

test('volatilité nulle : ni Sharpe, ni bêta, ni corrélation inventés', () => {
    const flat = fromReturns('F', repeat([0], 80));
    const result = run(hold('F'), [flat, INDEX]);
    assert.equal(result.portfolio.volatility.value, 0);
    assert.equal(result.portfolio.sharpe.reason, 'ZERO_VOLATILITY');
    assert.equal(result.portfolio.drawdown.value, 0);
    assert.equal(result.holdings[0].riskShare.reason, 'ZERO_VOLATILITY');
    assert.equal(run(hold('F', 'A'), [flat, fromReturns('A', A), INDEX]).correlation[0][1], null);
    assert.equal(run(hold('A'), [fromReturns('A', A), { ...flat, symbol: 'IDX' }]).relative.beta.reason, 'ZERO_VOLATILITY');
});

test('un taux sans risque absurde est refusé', () => {
    for (const riskFree of [0.9, -0.5, NaN]) assert.deepEqual(codes(run(hold('A'), [fromReturns('A', A)], { riskFree })), ['INVALID_RISK_FREE']);
});

test('des quantités invalides suspendent l’analyse', () => {
    const series = [fromReturns('A', A), fromReturns('B', B)];
    const result = run([{ symbol: 'A', shares: 5 }, { symbol: 'B', shares: -1 }], series);
    assert.deepEqual(codes(result), ['INVALID_WEIGHTS']);
    assert.equal(result.reasons[0].detail, 'NEGATIVE');
});

test('une valeur aberrante est conservée, et son effet est mesuré', () => {
    const shocked = A.map((r, i) => (i === 50 ? -0.45 : r));
    const result = run(hold('A', 'B'), [fromReturns('A', shocked), fromReturns('B', B), INDEX]);
    assert.equal(result.flagged.length, 1);
    assert.ok(result.portfolio.drawdown.value < -0.1);
    assert.ok(result.volatilityWithoutFlagged.value < result.portfolio.volatility.value / 2);
    assert.equal(run(hold('A'), [fromReturns('A', A), INDEX]).volatilityWithoutFlagged, null);
});

// --- Cohérence ---

test('un portefeuille composé de l’indice a un bêta de 1 et un écart nul', () => {
    const result = run(hold('IDX'), [INDEX]);
    assert.ok(near(result.relative.beta.value, 1));
    assert.ok(near(result.relative.excess.value, 0));
    assert.equal(result.diversification.reason, 'SINGLE_ASSET');
});

test('doubler toutes les quantités ne change que la valeur totale', () => {
    const series = [fromReturns('A', A), fromReturns('B', B), INDEX];
    const one = run([{ symbol: 'A', shares: 3 }, { symbol: 'B', shares: 1 }], series);
    const two = run([{ symbol: 'A', shares: 6 }, { symbol: 'B', shares: 2 }], series);
    assert.ok(near(two.totalValue, 2 * one.totalValue));
    assert.ok(near(two.portfolio.sharpe.value, one.portfolio.sharpe.value));
});

test('la conversion s’applique avant le rendement', () => {
    // Titre +10 %, dollar canadien -5 % : 1,10 x 0,95 - 1 = 4,5 %.
    const asset = fromReturns('C', [0.1], { currency: 'CAD' });
    const fx = fromReturns('CAD/USD', [-0.05], { kind: 'fx', first: 0.75 });
    const result = run(hold('C'), [asset, fx]);
    assert.ok(near(result.portfolio.cumulative.value, 0.045));
    assert.ok(near(result.totalValue, 110 * 0.7125));
});
