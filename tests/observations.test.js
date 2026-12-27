import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzePortfolio } from '../src/analytics/analyze.js';
import { observe, review } from '../src/analytics/observations.js';
import { RULES } from '../src/config.js';
import { DECISION_TEXT, tell } from '../src/ui/decisionText.js';
import { createFormat } from '../src/ui/format.js';
import { rollingBeta, rollingSharpe, rollingVolatility } from '../src/analytics/rolling.js';
import { fromReturns, near, repeat } from './helpers.js';

const A = fromReturns('A', repeat([0.05, -0.04, 0.02], 80));
const B = fromReturns('B', repeat([-0.004, 0.006], 80));
const INDEX = fromReturns('IDX', repeat([0.01, -0.005], 80), { kind: 'benchmark' });
const run = (symbols, series, more = {}) => analyzePortfolio({ positions: symbols.map(symbol => ({ symbol, shares: 1 })), series, base: 'USD', benchmark: 'IDX', riskFree: 0.02, ...more });
const codes = list => list.map(o => o.code);

test('constats : chaque chiffre vient du résultat', () => {
    const result = run(['A', 'B'], [A, B, INDEX]);
    const found = Object.fromEntries(observe(result, [{ symbol: 'A', status: 'review' }, { symbol: 'B', status: 'ready' }]).map(o => [o.code, o.facts]));
    assert.equal(found.COMPARISON.excess, result.relative.excess.value);
    assert.equal(found.RISK_DRIVER.symbol, 'A');
    assert.equal(found.RISK_DRIVER.share, result.holdings[0].riskShare.value);
    assert.equal(found.WORST_FALL.value, result.portfolio.drawdown.value);
    assert.equal(found.SPREAD.closest.value, result.correlation[1][0]);
    assert.deepEqual(found.DATA, { total: 2, flagged: ['A'] });
});

test('constats : sans taux sans risque, aucun verdict sur le Sharpe', () => {
    const { facts } = observe(run(['A', 'B'], [A, B, INDEX])).find(o => o.code === 'COMPARISON');
    assert.ok(['inside', 'edge', 'clear'].includes(facts.verdict));
    assert.equal(observe(run(['A'], [A, INDEX], { riskFree: null }))[0].facts.verdict, null);
});

test('constats : rien n’est affirmé sans donnée', () => {
    assert.deepEqual(observe({ status: 'blocked', reasons: [] }), []);
    assert.deepEqual(codes(observe(run(['A'], [A]))), ['WORST_FALL']);
    const equal = run(['A', 'C'], [A, { ...A, symbol: 'C' }, INDEX]);
    assert.ok(!codes(observe(equal)).includes('RISK_DRIVER'));
});

test('courbes glissantes : dernier point calculé sur la dernière fenêtre seulement', () => {
    const weeks = Array.from({ length: 10 }, (_, i) => `s${i}`);
    const returns = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.01, -0.01, 0.01, -0.01];
    const points = rollingVolatility(weeks, returns, 4);
    assert.equal(points.length, 7);
    assert.equal(points[0].week, 's3');
    assert.ok(near(points.at(-1).value, Math.sqrt(4e-4 / 3) * Math.sqrt(52)));
    assert.equal(rollingSharpe(weeks, returns, 0, 4).length, 4, 'les trois fenêtres sans variation sont omises');
    assert.deepEqual(rollingSharpe(weeks, returns, null, 4), []);
    assert.ok(near(rollingBeta(weeks, returns.map(r => 2 * r), returns, 4).at(-1).value, 2));
});

// Résultat minimal, dont chaque valeur se règle à la main.
const fake = ({ gap = 0, error = 0.5, weights = [0.5, 0.5], shares = [0.5, 0.5], pair = 0, depth = 0, recent = 0.2, usual = 0.2, explained = 0.3, currencies = ['USD', 'USD'] } = {}) => ({
    status: 'ok', base: 'USD', weeks: ['w0', 'w1'], reference: { drawdown: { value: -0.1 } },
    portfolio: { drawdown: { value: 0 }, volatility: { value: usual } },
    relative: { excess: { value: 0.1 }, sharpeGap: { value: gap, standardError: error }, beta: { value: 1, explained } },
    series: { depth: [0, depth], volatility: Array(30).fill({ value: recent }) },
    concentration: { largest: Math.max(...weights), effectiveHoldings: 2 }, diversification: { value: 1.2 }, correlation: [[1, pair], [pair, 1]],
    holdings: weights.map((weight, i) => ({ symbol: 'AB'[i], weight, currency: currencies[i], riskShare: { value: shares[i] }, volatility: { value: 0.2 } }))
});
const state = (code, options) => review(fake(options)).find(r => r.code === code);

test('constats : la marge décide, quel que soit le signe de l’écart', () => {
    // Marge : 1,96 x 0,5 = 0,98. Zone fragile jusqu'à 1,225.
    const verdict = gap => state('COMPARISON', { gap }).facts.verdict;
    assert.deepEqual([0.2, 0.97, 0.99, 1.22, 1.23, -0.5, -1.1, -3].map(verdict), ['inside', 'inside', 'edge', 'edge', 'clear', 'inside', 'edge', 'clear']);
});

test('règles : chaque seuil se déclenche à la valeur annoncée, pas avant', () => {
    const at = (code, name, below, reached) => {
        assert.equal(state(code, below).fired, false, `${code} trop tôt`);
        assert.equal(state(code, reached).fired, true, `${code} manqué`);
        assert.equal(state(code, reached).threshold, RULES[name]);
    };
    at('RISK_DRIVER', 'riskOverWeight', { shares: [0.549, 0.451] }, { shares: [0.5501, 0.4499] });
    at('LARGE_POSITION', 'largestWeight', { weights: [0.349, 0.34] }, { weights: [0.35, 0.65] });
    at('CLOSE_PAIR', 'closePair', { pair: 0.699 }, { pair: 0.7 });
    at('DECLINE_NOW', 'currentDecline', { depth: -0.049 }, { depth: -0.05 });
    at('MARKET_LINK', 'marketExplained', { explained: 0.499 }, { explained: 0.5 });
    at('CURRENCY', 'foreignCurrency', { weights: [0.91, 0.09], currencies: ['USD', 'CAD'] }, { weights: [0.9, 0.1], currencies: ['USD', 'CAD'] });
    at('VOLATILITY_SHIFT', 'volatilityShift', { recent: 0.249 }, { recent: 0.2501 });
    assert.equal(state('VOLATILITY_SHIFT', { recent: 0.159 }).fired, true, 'baisse de volatilité');
});

test('constats : textes complets dans les deux langues, sans conseil d’achat ou de vente', () => {
    const extremes = { gap: 1, shares: [0.9, 0.1], pair: 0.8, depth: -0.2, recent: 0.4, explained: 0.8, weights: [0.6, 0.4], currencies: ['USD', 'CAD'] };
    const rules = [...review(fake(extremes), [{ symbol: 'A', status: 'review' }]), ...observe(run(['A', 'B'], [A, B, INDEX]))];
    assert.equal(new Set(rules.map(r => r.code)).size, 11);
    for (const language of ['fr', 'en']) {
        for (const r of rules.filter(x => x.code !== 'DECLINE_NOW' || x.facts.since !== 'w0')) {
            const text = tell(r, DECISION_TEXT[language], createFormat(language), { benchmark: 'IDX' });
            for (const part of ['figure', 'claim', 'meaning', 'limit', 'question']) assert.ok(text[part]?.length > 0, `${r.code} ${part}`);
            const all = JSON.stringify(text);
            assert.ok(!/undefined|NaN|\[object/.test(all), `${r.code} : ${all}`);
            assert.ok(!/\b(achetez|vendez|vous devriez|il faut vendre|you should|buy more|sell)\b/i.test(all.replace('sans vendre', '').replace('without selling', '')), r.code);
        }
    }
});
