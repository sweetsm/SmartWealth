import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chords, engraving, heat, petalArea, petals } from '../src/charts/fingerprintGeometry.js';
import { linePath, spreadLabels, ticks } from '../src/charts/scale.js';
import { near } from './helpers.js';

const holding = (symbol, weight, share, volatility = 0.2) => ({ symbol, weight, riskShare: { value: share }, volatility: { value: volatility } });
const SET = [holding('A', 0.5, 0.7), holding('B', 0.3, 0.25), holding('C', 0.2, 0.05)];

test('empreinte : la surface d’un pétale est proportionnelle à sa part du risque', () => {
    const { shapes } = petals(SET, 90, 230);
    const areas = shapes.map(s => petalArea(s, 90));
    const total = areas.reduce((a, b) => a + b, 0);
    SET.forEach((h, i) => assert.ok(near(areas[i] / total, h.riskShare.value), h.symbol));
});

test('empreinte : l’angle est proportionnel au poids', () => {
    const { shapes } = petals(SET, 90, 230);
    const angles = shapes.map(s => s.end - s.start);
    assert.ok(near(angles[0] / angles[2], 2.5));
    assert.ok(near(angles[0] / angles[1], 5 / 3));
});

test('empreinte : le cercle pointillé correspond à un risque égal au poids', () => {
    const { shapes, neutral } = petals([holding('A', 0.6, 0.6), holding('B', 0.4, 0.4)], 90, 230);
    shapes.forEach(s => assert.ok(near(s.radius, neutral)));
});

test('empreinte : risque négatif ou inconnu, aucun tracé invalide', () => {
    const { shapes, neutral } = petals([holding('A', 0.8, 1.1), holding('B', 0.2, -0.1), holding('C', 0, null, null)], 90, 230);
    assert.ok(near(shapes[1].radius, 90));
    assert.equal(shapes[2].radius, neutral);
    shapes.forEach(s => assert.ok(!engraving(s, 90, 5).includes('NaN')));
    assert.ok(Math.max(...shapes.map(s => s.radius)) <= 230 + 1e-9);
});

test('empreinte : plus la corrélation est forte, plus le faisceau compte de fils', () => {
    const { shapes } = petals(SET, 90, 230);
    const links = chords(shapes, [[1, 0.8, 0.1], [0.8, 1, null], [0.1, null, 1]], 90);
    assert.deepEqual(links.map(l => l.path.split('M').length - 1), [8, 1]);
});

test('teinte : neutre jusqu’au poids, pleine à une fois et demie', () => {
    assert.deepEqual([heat(0.1, 0.2), heat(0.2, 0.2), heat(0.3, 0.2), heat(null, 0.2)].map(v => Number(v.toFixed(6))), [0, 0, 1, 0]);
});

test('graduations rondes qui couvrent les valeurs', () => {
    assert.deepEqual(ticks(97, 252, 5), [50, 100, 150, 200, 250, 300]);
    assert.deepEqual(ticks(-0.139, 0, 3), [-0.15, -0.1, -0.05, 0]);
    for (const [a, b] of [[0, 0], [3, 3], [-2, 1]]) assert.ok(ticks(a, b).every(Number.isFinite));
});

test('une valeur absente coupe la courbe au lieu d’être interpolée', () => {
    assert.equal(linePath([[0, 0], [1, 1], null, [3, 3]]), 'M0.0,0.0L1.0,1.0M3.0,3.0');
});

test('étiquettes écartées sans sortir du cadre', () => {
    const labels = spreadLabels([{ y: 98 }, { y: 99 }, { y: 97 }], 10, 0, 100).map(l => l.y).sort((a, b) => a - b);
    assert.deepEqual(labels, [80, 90, 100]);
});
