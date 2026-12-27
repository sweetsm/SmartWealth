import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createDemoSource } from '../src/data/demoSource.js';
import { loadPortfolioData } from '../src/data/loadPortfolioData.js';
import { assessSeries, weeklyReturns } from '../src/quality/checks.js';

const dataset = JSON.parse(readFileSync(new URL('../data/demo.json', import.meta.url)));
const demo = createDemoSource(dataset);
const report = async symbol => assessSeries(await demo.getSeries(symbol), demo.asOf);

test('la démo se charge sans réseau, avec indice et taux de change', async () => {
    const { series, errors } = await loadPortfolioData(demo, demo.portfolio.map(p => p.symbol), 'USD');
    assert.equal(errors.length, 0);
    assert.deepEqual(series.map(s => s.symbol).sort(), ['AXM.SIM', 'BRL.SIM', 'CAD/USD', 'HLX.SIM', 'LUM.SIM', 'MKT.SIM', 'NRV.SIM']);
    assert.ok(series.every(s => s.source === 'simulated'));
});

test('les anomalies volontaires sont toutes détectées', async () => {
    assert.equal((await report('LUM.SIM')).missing.length, 2);
    assert.equal((await report('AXM.SIM')).corporateActions.length, 1);
    assert.ok((await report('KTO.SIM')).outliers.some(o => Math.abs(o.value + 0.31) < 0.001));
    assert.equal((await report('MKT.SIM')).status, 'ready');
});

test('aucun couple de titres n’est identique, contrairement à la version 1', async () => {
    const all = await Promise.all(demo.symbols.map(s => demo.getSeries(s)));
    const returns = all.map(s => new Map(weeklyReturns(s.points).map(r => [r.week, r.value])));
    for (let i = 0; i < returns.length; i++) {
        for (let j = i + 1; j < returns.length; j++) {
            const pairs = [...returns[i]].filter(([w]) => returns[j].has(w)).map(([w, v]) => [v, returns[j].get(w)]);
            const mean = k => pairs.reduce((s, p) => s + p[k], 0) / pairs.length;
            const [ma, mb] = [mean(0), mean(1)];
            const sum = f => pairs.reduce((s, [a, b]) => s + f(a - ma, b - mb), 0);
            const correlation = sum((a, b) => a * b) / Math.sqrt(sum(a => a * a) * sum((_, b) => b * b));
            assert.ok(correlation < 0.95, `${demo.symbols[i]} / ${demo.symbols[j]} : ${correlation}`);
        }
    }
});

test('un jeu de données non marqué comme simulé est refusé', () => {
    assert.throws(() => createDemoSource({ ...dataset, simulated: false }), { code: 'BAD_RESPONSE' });
});
