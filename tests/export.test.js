import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { analyzePortfolio } from '../src/analytics/analyze.js';
import { createDemoSource } from '../src/data/demoSource.js';
import { loadPortfolioData } from '../src/data/loadPortfolioData.js';
import { fileName, toCsv } from '../src/export/csv.js';
import { holdingTable, indicatorTable, simulationTable, weeklyTable } from '../src/export/tables.js';
import { compareWeights } from '../src/scenario/compare.js';
import { replay } from '../src/scenario/stress.js';
import { ANALYSIS_TEXT } from '../src/ui/analysisText.js';
import { TEXT } from '../src/ui/i18n.js';
import { DECISION_TEXT } from '../src/ui/decisionText.js';
import { near } from './helpers.js';

const demo = createDemoSource(JSON.parse(readFileSync(new URL('../data/demo.json', import.meta.url))));
const { series } = await loadPortfolioData(demo, demo.portfolio.map(p => p.symbol), 'USD');
const input = { positions: demo.portfolio, series, base: 'USD', benchmark: demo.benchmark, periodWeeks: 156, riskFree: 0.03 };
const result = analyzePortfolio(input);
const comparison = compareWeights(input, result, [0.2, 0.2, 0.2, 0.2, 0.2]);
const shock = { market: -0.2, symbol: 'AXM.SIM', own: -0.1, currency: 0 };
const context = (language, more = {}) => {
    const a = ANALYSIS_TEXT[language];
    return { result, comparison, shock, replays: [4, 13].map(n => replay(result, comparison.scenario, n)), x: a.csv, a, nature: a.csv.natures.demo, metricName: k => (k === 'largest' ? a.lab.largest : a.metrics[k][0]), ...more };
};

// Lecteur CSV minimal, écrit séparément, pour relire ce que l'export a produit.
function parse(text, separator) {
    const rows = [[]];
    let field = '';
    let quoted = false;
    const body = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < body.length; i++) {
        const c = body[i];
        if (quoted) {
            if (c === '"' && body[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false;
            else field += c;
        } else if (c === '"') quoted = true;
        else if (c === separator) { rows.at(-1).push(field); field = ''; } else if (c === '\n') { rows.at(-1).push(field.replace(/\r$/, '')); field = ''; rows.push([]); } else field += c;
    }
    return rows.slice(0, -1);
}

test('CSV : séparateur et décimales selon la langue, marque UTF-8', () => {
    assert.equal(toCsv(['a', 'b'], [[1.5, 'x']], 'fr'), '\uFEFFa;b\r\n1,5;x\r\n');
    assert.equal(toCsv(['a', 'b'], [[1.5, 'x']], 'en'), '\uFEFFa,b\r\n1.5,x\r\n');
});

test('CSV : guillemets, séparateurs, retours à la ligne et valeurs absentes', () => {
    const [, row] = parse(toCsv(['a', 'b', 'c', 'd', 'e'], [['dit "oui"', 'x;y', 'l1\nl2', null, NaN]], 'fr'), ';');
    assert.deepEqual(row, ['dit "oui"', 'x;y', 'l1\nl2', '', '']);
});

test('CSV : un texte ne peut pas devenir une formule, un nombre négatif reste un nombre', () => {
    const [, row] = parse(toCsv(['a', 'b', 'c', 'd', 'e'], [['=1+1', '+A1', '@SUM(A1)', '-2+3', -0.25]], 'en'), ',');
    assert.deepEqual(row, ["'=1+1", "'+A1", "'@SUM(A1)", "'-2+3", '-0.25']);
});

for (const [language, separator, decimal] of [['fr', ';', ','], ['en', ',', '.']]) {
    test(`exports (${language}) : relus, ils redonnent les résultats`, () => {
        const tables = [indicatorTable, holdingTable, weeklyTable, simulationTable].map(build => build(context(language)));
        const [indicators, holdings, weekly, simulation] = tables.map(t => parse(toCsv(t.headers, t.rows, language), separator));
        const number = text => Number(text.replace(decimal, '.'));
        assert.ok(near(number(indicators[1][1]), result.portfolio.cumulative.value));
        assert.ok(near(number(holdings[2][3]), result.holdings[1].weight));
        assert.ok(near(number(weekly.at(-1)[1]), result.path.at(-1) * 100));
        assert.ok(near(number(simulation[1][3]), 0.2));
        assert.equal(weekly.length, result.weeks.length + 1);
        const nature = ANALYSIS_TEXT[language].csv.natures.demo;
        [indicators, holdings, weekly, simulation].forEach(rows => rows.forEach((row, i) => {
            assert.equal(row.length, rows[0].length, 'colonnes');
            if (i) assert.equal(row.at(-1), nature);
            assert.ok(!row.some(c => /undefined|NaN|\[object/.test(c)), row.join('|'));
        }));
    });
}

test('simulation exportée : passé et projection ne se mélangent pas', () => {
    const { rows } = simulationTable(context('fr'));
    const { kinds } = ANALYSIS_TEXT.fr.csv;
    const of = kind => rows.filter(r => r[0] === kind).map(r => r[1]);
    assert.equal(of(kinds.projection).length, 2);
    assert.equal(of(kinds.assumption).length, 3);
    assert.equal(of(kinds.weight).length, 5);
    assert.ok(of(kinds.history).length > 10);
    assert.equal(rows.length, [kinds.projection, kinds.assumption, kinds.weight, kinds.history].reduce((n, k) => n + of(k).length, 0));
});

test('séries hebdomadaires : colonnes du scénario seulement si les poids ont changé', () => {
    const same = compareWeights(input, result, result.holdings.map(h => h.weight));
    assert.equal(weeklyTable(context('fr')).headers.length - weeklyTable(context('fr', { comparison: same })).headers.length, 2);
});

test('indicateur absent : cellule vide et raison écrite, jamais zéro', () => {
    const short = analyzePortfolio({ ...input, periodWeeks: 26 });
    const row = indicatorTable(context('fr', { result: short })).rows.find(r => r[0] === 'Ratio de Sharpe');
    assert.equal(row[1], null);
    assert.match(row[3], /52 semaines/);
});

test('aucun cours exporté', () => {
    const last = series[0].points.at(-1).close;
    for (const build of [indicatorTable, holdingTable, weeklyTable, simulationTable]) assert.ok(!build(context('en')).rows.flat().includes(last));
});

test('nom de fichier : nature, date et langue visibles', () => {
    assert.equal(fileName('weekly', { mode: 'live', last: '2026-12-18', language: 'en' }), 'smartwealth_weekly_live_2026-12-18_en.csv');
});

test('textes : mêmes clés en français et en anglais', () => {
    const shape = value => (value && Object.getPrototypeOf(value) === Object.prototype ? Object.fromEntries(Object.keys(value).sort().map(k => [k, shape(value[k])])) : Array.isArray(value) ? value.length : typeof value);
    for (const text of [TEXT, ANALYSIS_TEXT, DECISION_TEXT]) assert.deepEqual(shape(text.fr), shape(text.en));
});
