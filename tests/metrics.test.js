import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annualizedReturn, beta, concentration, cumulativeReturn, maxDrawdown, sharpeRatio, volatility, weeklyRate } from '../src/analytics/metrics.js';
import { correlation, covariance, deviation } from '../src/analytics/stats.js';
import { near, repeat } from './helpers.js';

// Exemples calculés à la main.

test('écart type et covariance d’échantillon', () => {
    // Écarts à la moyenne 5 : -3 -1 -1 -1 0 0 2 4. Somme des carrés 32, divisée par 7.
    assert.ok(near(deviation([2, 4, 4, 4, 5, 5, 7, 9]), Math.sqrt(32 / 7)));
    assert.ok(near(covariance([1, 2, 3], [2, 4, 9]), 3.5));
    assert.throws(() => covariance([1, 2], [1]), RangeError);
});

test('corrélation : +1, -1, 0, et non définie si une série ne varie pas', () => {
    assert.ok(near(correlation([1, 2, 3], [10, 20, 30]), 1));
    assert.ok(near(correlation([1, 2, 3], [3, 2, 1]), -1));
    assert.ok(near(correlation([1, 2, 1, 2], [1, 1, 2, 2]), 0));
    assert.equal(correlation([1, 1, 1], [1, 2, 3]), null);
});

test('rendement cumulé : +10 % puis -10 % donne -1 %', () => {
    assert.ok(near(cumulativeReturn([1, 1.1, 0.99]).value, -0.01));
});

test('rendement annualisé : +21 % en 104 semaines donne 10 % par an', () => {
    assert.ok(near(annualizedReturn([1, 1.21], 104).value, 0.1));
    assert.deepEqual(annualizedReturn([1, 1.21], 51), { value: null, reason: 'INSUFFICIENT_HISTORY', needed: 52, available: 51 });
});

test('volatilité : ±1 % en alternance', () => {
    // Moyenne 0, somme des carrés 52 x 0,0001, divisée par 51, puis annualisée.
    assert.ok(near(volatility(repeat([0.01, -0.01], 52)).value, 0.01 * Math.sqrt(52 / 51) * Math.sqrt(52)));
    assert.equal(volatility(repeat([0.01, -0.01], 25)).reason, 'INSUFFICIENT_HISTORY');
});

test('ratio de Sharpe et son erreur type', () => {
    const returns = repeat([0.02, -0.01], 52);
    const weekly = 0.005 / (0.015 * Math.sqrt(52 / 51));
    const result = sharpeRatio(returns, 0);
    assert.ok(near(result.value, weekly * Math.sqrt(52)));
    assert.ok(near(result.standardError, Math.sqrt((1 + weekly ** 2 / 2) / 52) * Math.sqrt(52)));
});

test('le taux sans risque est composé, pas divisé', () => {
    assert.ok(near((1 + weeklyRate(0.03)) ** 52, 1.03));
});

test('ratio de Sharpe non calculé : taux absent, volatilité nulle, historique court', () => {
    assert.equal(sharpeRatio(repeat([0.01, -0.01], 60), null).reason, 'RISK_FREE_MISSING');
    assert.equal(sharpeRatio(repeat([0.01], 60), 0).reason, 'ZERO_VOLATILITY');
    assert.equal(sharpeRatio(repeat([0.01, -0.01], 51), 0).reason, 'INSUFFICIENT_HISTORY');
});

test('perte maximale : sommet, creux et retour', () => {
    const weeks = ['s0', 's1', 's2', 's3', 's4', 's5'];
    const result = maxDrawdown([1, 1.2, 0.9, 1.0, 1.25, 1.1], weeks);
    assert.ok(near(result.value, -0.25));
    assert.deepEqual([result.peak, result.trough, result.recovery], ['s1', 's2', 's4']);
    assert.equal(maxDrawdown([1, 0.5, 0.8], weeks).recovery, null);
    assert.equal(maxDrawdown([1, 1.1, 1.2], weeks).value, 0);
});

test('bêta : 2 si le titre double chaque mouvement de l’indice', () => {
    const index = repeat([0.01, -0.02, 0.015], 60);
    assert.ok(near(beta(index.map(r => 2 * r + 0.001), index).value, 2));
    assert.equal(beta(index, repeat([0], 60)).reason, 'ZERO_VOLATILITY');
});

test('concentration : 4 titres égaux valent 4, un titre dominant beaucoup moins', () => {
    assert.ok(near(concentration([0.25, 0.25, 0.25, 0.25]).effectiveHoldings, 4));
    assert.ok(near(concentration([0.7, 0.1, 0.1, 0.1]).effectiveHoldings, 1 / 0.52));
    assert.equal(concentration([1]).effectiveHoldings, 1);
});
