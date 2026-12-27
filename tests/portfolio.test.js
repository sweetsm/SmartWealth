import assert from 'node:assert/strict';
import { test } from 'node:test';
import { riskContributions, simulate, validateWeights, weightsFromValues } from '../src/analytics/portfolio.js';
import { near } from './helpers.js';

test('les pondérations invalides sont refusées', () => {
    assert.equal(validateWeights([]), 'EMPTY');
    assert.equal(validateWeights([0.5, NaN]), 'NOT_A_NUMBER');
    assert.equal(validateWeights([0.5, Infinity]), 'NOT_A_NUMBER');
    assert.equal(validateWeights([0.5, '0.5']), 'NOT_A_NUMBER');
    assert.equal(validateWeights([1.2, -0.2]), 'NEGATIVE');
    assert.equal(validateWeights([0.5, 0.4]), 'SUM_NOT_ONE');
    assert.equal(validateWeights([0.1, 0.2, 0.7]), null);
    assert.equal(validateWeights(weightsFromValues([0, 0])), 'NOT_A_NUMBER');
    assert.throws(() => simulate([0.5, 0.4], [[0], [0]], [1], 13), RangeError);
});

test('sans rééquilibrage, les poids dérivent', () => {
    // 50/50, A gagne 10 % deux fois, B ne bouge pas : 0,5 x 1,21 + 0,5.
    const { path } = simulate([0.5, 0.5], [[0.1, 0.1], [0, 0]], [1, 1], 13);
    assert.ok(near(path[2], 1.105));
});

test('avec un rééquilibrage chaque semaine, les poids restent fixes', () => {
    const { path } = simulate([0.5, 0.5], [[0.1, 0.1], [0, 0]], [1, 1], 1);
    assert.ok(near(path[2], 1.05 ** 2));
});

test('une semaine manquante compte dans le délai de rééquilibrage', () => {
    const returns = [[0.1, 0.1, 0.1], [0, 0, 0]];
    const { path } = simulate([0.5, 0.5], returns, [1, 2, 1], 3);
    assert.ok(near(path[3], 1.105 * 1.05));
});

test('les contributions au risque totalisent 100 %', () => {
    // Variances 0,04 et 0,01, sans corrélation, 50/50 : 80 % et 20 % du risque.
    const { shares } = riskContributions([0.5, 0.5], [[0.04, 0], [0, 0.01]]);
    assert.ok(near(shares[0], 0.8) && near(shares[1], 0.2));
    assert.equal(riskContributions([0.5, 0.5], [[0, 0], [0, 0]]).shares, null);
});
