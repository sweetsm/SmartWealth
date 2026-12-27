import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzePortfolio } from '../src/analytics/analyze.js';
import { sharpeGap } from '../src/analytics/metrics.js';
import { fullScale, petalArea, petals } from '../src/charts/fingerprintGeometry.js';
import { compareWeights } from '../src/scenario/compare.js';
import { CALM, isCalm, replay, stress, validShock, worstWindow } from '../src/scenario/stress.js';
import { equalWeights, sameWeights, setWeight, transfer, turnover } from '../src/scenario/weights.js';
import { fromReturns, near, repeat } from './helpers.js';

const sum = values => values.reduce((a, b) => a + b, 0);
const MARKET = repeat([0.02, -0.015, 0.004, -0.007, 0.011], 90);
const INDEX = fromReturns('IDX', MARKET, { kind: 'benchmark' });
const A = fromReturns('A', MARKET.map((m, i) => 1.5 * m + (i % 3 - 1) * 0.004));
const B = fromReturns('B', MARKET.map((m, i) => 0.5 * m + (i % 4 - 1.5) * 0.003));
const C = fromReturns('C', repeat([0.01, -0.006, 0.002], 90), { currency: 'CAD' });
const FX = fromReturns('CAD/USD', repeat([0.001, -0.001], 90), { kind: 'fx', first: 0.75 });
const positions = [{ symbol: 'A', shares: 3 }, { symbol: 'B', shares: 1 }];
const input = { positions, series: [A, B, INDEX], base: 'USD', benchmark: 'IDX', riskFree: 0.02, periodWeeks: null };
const initial = analyzePortfolio(input);

// --- Poids ---

test('fixer un poids : somme à 1, proportions des autres gardées', () => {
    const next = setWeight([0.5, 0.3, 0.2], 0, 0.2);
    assert.ok(near(sum(next), 1));
    assert.ok(near(next[0], 0.2));
    assert.ok(near(next[1] / next[2], 1.5));
});

test('fixer un poids : bornes et cas dégénérés', () => {
    assert.deepEqual(setWeight([0.5, 0.5], 0, 4), [1, 0]);
    assert.deepEqual(setWeight([0.5, 0.5], 0, -1), [0, 1]);
    // Tout était sur un titre : le reste se partage à parts égales, sans division par zéro.
    const back = setWeight([1, 0, 0], 0, 0.4);
    assert.ok([0.4, 0.3, 0.3].every((w, i) => near(back[i], w)));
    assert.deepEqual(setWeight([1], 0, 0.3), [1]);
});

test('déplacer une frontière : deux titres changent, les autres non', () => {
    const next = transfer([0.5, 0.3, 0.2], 0, 1, 0.1);
    assert.ok([0.4, 0.4, 0.2].every((w, i) => near(next[i], w)));
    assert.ok([0, 0.8, 0.2].every((w, i) => near(transfer([0.5, 0.3, 0.2], 0, 1, 9)[i], w)), 'pas de poids négatif');
    assert.ok([0.8, 0, 0.2].every((w, i) => near(transfer([0.5, 0.3, 0.2], 0, 1, -9)[i], w)), 'dans l’autre sens');
});

test('mille déplacements : la somme reste à 1, sans poids négatif', () => {
    let weights = equalWeights(6);
    for (let k = 0; k < 1000; k++) weights = k % 2 ? transfer(weights, k % 6, (k * 7 + 1) % 6, ((k % 13) - 6) / 50) : setWeight(weights, (k * 5) % 6, (k % 11) / 10);
    assert.ok(Math.abs(sum(weights) - 1) < 1e-9);
    assert.ok(weights.every(w => w >= 0));
});

test('valeur déplacée : la moitié des écarts absolus', () => {
    assert.ok(near(turnover([0.5, 0.5], [0.2, 0.8]), 0.3));
    assert.equal(sameWeights([0.5, 0.5], [0.5, 0.5]), true);
    assert.equal(sameWeights([0.5, 0.5], [0.501, 0.499]), false);
});

// --- Comparaison ---

test('scénario identique : aucun écart, nulle part', () => {
    const same = compareWeights(input, initial, initial.holdings.map(h => h.weight));
    assert.equal(same.changed, false);
    same.rows.forEach(r => assert.ok(Math.abs(r.change) < 1e-12, r.key));
    assert.ok(Math.abs(same.gap.value) < 1e-12 && same.gap.standardError < 1e-6);
});

test('le scénario ne modifie ni les positions, ni le résultat initial', () => {
    const before = JSON.stringify([positions, initial, input]);
    const { scenario } = compareWeights(input, initial, [0.1, 0.9]);
    stress(scenario, { ...CALM, market: -0.3 });
    assert.equal(JSON.stringify([positions, initial, input]), before);
    assert.deepEqual(scenario.weeks, initial.weeks);
});

test('tout sur un titre : le scénario devient ce titre', () => {
    const { scenario } = compareWeights(input, initial, [0, 1]);
    assert.ok(near(scenario.path.at(-1), scenario.holdings[1].path.at(-1)));
    assert.ok(near(scenario.portfolio.volatility.value, scenario.holdings[1].volatility.value));
    assert.equal(scenario.holdings[0].riskShare.value, 0);
    assert.ok(near(scenario.concentration.effectiveHoldings, 1));
});

test('poids invalides : scénario refusé avec la raison', () => {
    const code = weights => compareWeights(input, initial, weights).reasons?.[0].detail;
    assert.deepEqual([[0.5, 0.6], [1.2, -0.2], [NaN, 1], [1]].map(code), ['SUM_NOT_ONE', 'NEGATIVE', 'NOT_A_NUMBER', 'WRONG_LENGTH']);
});

test('écart de Sharpe : signe inversé, même erreur, quand on échange les portefeuilles', () => {
    const [a, b] = [initial, compareWeights(input, initial, [0.2, 0.8]).scenario].map(r => r.weekly.returns);
    const [x, y] = [sharpeGap(a, b, 0.02), sharpeGap(b, a, 0.02)];
    assert.ok(near(x.value, -y.value) && near(x.standardError, y.standardError));
    assert.equal(sharpeGap(a, b, null).reason, 'RISK_FREE_MISSING');
    assert.equal(sharpeGap(a.slice(0, 20), b.slice(0, 20), 0.02).reason, 'INSUFFICIENT_HISTORY');
    assert.equal(sharpeGap(a, a.map(() => 0.001), 0.02).reason, 'ZERO_VOLATILITY');
});

// --- Chocs ---

test('choc nul : aucun effet', () => {
    const { value, margin } = stress(initial, CALM);
    assert.equal(value, 0);
    assert.equal(margin, 0);
    assert.equal(isCalm(CALM), true);
});

test('choc de marché : égal au bêta du portefeuille fois le choc, effets par titre compris', () => {
    const result = stress(initial, { ...CALM, market: -0.2 });
    const byHand = sum(initial.holdings.map((h, i) => h.weight * initial.relative.betas[i].value * -0.2));
    assert.ok(near(result.value, byHand));
    assert.ok(near(sum(result.effects.map(e => e.effect)), result.value));
    assert.ok(result.margin > 0);
});

test('choc sur un titre : ne touche que lui', () => {
    const result = stress(initial, { ...CALM, symbol: 'B', own: -0.4 });
    assert.ok(near(result.value, initial.holdings[1].weight * -0.4));
    assert.equal(result.effects[0].effect, 0);
});

test('choc de devise : seulement les titres cotés dans une autre devise', () => {
    const mixed = analyzePortfolio({ ...input, positions: [...positions, { symbol: 'C', shares: 2 }], series: [A, B, C, FX, INDEX] });
    const result = stress(mixed, { ...CALM, currency: -0.1 });
    assert.ok(near(result.value, mixed.holdings[2].weight * -0.1));
    assert.equal(stress(initial, { ...CALM, currency: -0.1 }).value, 0);
    // Les chocs se composent : (1 - 40 %) x (1 - 10 %) - 1 = -46 %.
    assert.ok(near(stress(mixed, { ...CALM, symbol: 'C', own: -0.4, currency: -0.1 }).effects[2].change, -0.46));
});

test('un titre ne perd jamais plus de 100 %', () => {
    const result = stress(initial, { market: -0.5, symbol: 'A', own: -0.9, currency: 0 });
    assert.equal(result.effects[0].change, -1);
});

test('choc hors limites ou illisible : refusé', () => {
    for (const shock of [{ market: -0.6 }, { market: NaN }, { own: -0.95 }, { currency: 0.5 }]) {
        assert.equal(validShock({ ...CALM, ...shock }), false);
        assert.throws(() => stress(initial, { ...CALM, ...shock }), RangeError);
    }
});

test('sans bêta, le choc de marché donne une raison ; le choc sur un titre reste possible', () => {
    const alone = analyzePortfolio({ ...input, series: [A, B] });
    assert.deepEqual([stress(alone, { ...CALM, market: -0.2 }).value, stress(alone, { ...CALM, market: -0.2 }).reason], [null, 'BENCHMARK_MISSING']);
    assert.ok(stress(alone, { ...CALM, symbol: 'A', own: -0.1 }).value < 0);
    const short = analyzePortfolio({ ...input, periodWeeks: 26 });
    assert.equal(stress(short, { ...CALM, market: -0.2 }).reason, 'INSUFFICIENT_HISTORY');
});

// --- Pires intervalles ---

test('pire intervalle : dates et valeur exactes, semaines manquantes ignorées', () => {
    const weeks = ['2025-01-03', '2025-01-10', '2025-01-17', '2025-01-24', '2025-02-07'];
    const found = worstWindow(weeks, [1, 1.2, 0.9, 1, 0.5], 1);
    assert.deepEqual([found.start, found.end], ['2025-01-10', '2025-01-17']);
    assert.ok(near(found.value, -0.25));
    // La chute la plus forte s'étale sur deux semaines : elle n'entre pas dans une mesure d'une semaine.
    assert.equal(worstWindow(weeks, [1, 1.2, 0.9, 1, 0.5], 2).start, '2025-01-24');
    assert.equal(worstWindow(weeks, [1, 1.2, 0.9, 1, 0.5], 26), null);
    assert.equal(worstWindow(weeks, [1, null, 0.9, 1, 1], 1).start, '2025-01-17');
});

test('pires moments rejoués : mêmes dates pour l’indice et les deux portefeuilles', () => {
    const { scenario } = compareWeights(input, initial, [0.2, 0.8]);
    const result = replay(initial, scenario, 4);
    const [i, j] = [result.start, result.end].map(w => initial.weeks.indexOf(w));
    assert.equal(result.guide, 'index');
    // C'est bien la pire période de l'indice, même quand celle du portefeuille est ailleurs.
    const other = { ...initial, path: initial.path.map((v, k) => (k === 60 ? v * 0.5 : v)) };
    assert.equal(replay(other, scenario, 4).start, result.start);
    assert.notEqual(worstWindow(other.weeks, other.path, 4).start, result.start);
    assert.ok(near(result.initial, initial.path[j] / initial.path[i] - 1));
    assert.ok(near(result.scenario, scenario.path[j] / scenario.path[i] - 1));
    const alone = analyzePortfolio({ ...input, series: [A, B] });
    assert.deepEqual([replay(alone, alone, 4).guide, replay(alone, alone, 4).index], ['portfolio', null]);
});

// --- Empreintes comparées ---

test('deux empreintes : une seule échelle, donc des surfaces comparables', () => {
    const { scenario } = compareWeights(input, initial, [0.3, 0.7]);
    const scale = fullScale(initial.holdings, scenario.holdings);
    const perRisk = [initial, scenario].flatMap(r => petals(r.holdings, 90, 230, scale).shapes.map((s, i) => petalArea(s, 90) / r.holdings[i].riskShare.value));
    perRisk.forEach(v => assert.ok(near(v, perRisk[0])));
});

test('empreinte : un poids nul ne produit aucun tracé invalide', () => {
    const { scenario } = compareWeights(input, initial, [0, 1]);
    petals(scenario.holdings, 90, 230).shapes.forEach(s => assert.ok([s.start, s.end, s.radius].every(Number.isFinite)));
});
