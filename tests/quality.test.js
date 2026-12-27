import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addWeeks } from '../src/data/calendar.js';
import { assessSeries, commonPeriod, corporateActions, missingWeeks, outliers, weeklyReturns } from '../src/quality/checks.js';

// Série calme (+1 %, -1 % en alternance), modifiable semaine par semaine.
function calm(count, change = () => null, first = '2025-01-03') {
    let price = 100;
    return Array.from({ length: count }, (_, i) => {
        if (i > 0) price *= 1 + (change(i) ?? (i % 2 ? 0.01 : -0.01));
        return { week: addWeeks(first, i), close: price, adjClose: price, dividend: 0 };
    });
}
const series = points => ({ symbol: 'X', points, dropped: { invalid: 0, duplicate: 0, incomplete: 0 }, expired: false });

test('trouve les semaines manquantes et ne calcule pas de rendement par-dessus', () => {
    const points = calm(60);
    points.splice(20, 2);
    assert.deepEqual(missingWeeks(points), [addWeeks('2025-01-03', 20), addWeeks('2025-01-03', 21)]);
    assert.equal(weeklyReturns(points).length, 56);
});

test('signale une chute de 40 %, pas une semaine à -6 %', () => {
    const found = outliers(calm(80, i => (i === 30 ? -0.4 : i === 50 ? -0.06 : null)));
    assert.equal(found.length, 1);
    assert.ok(Math.abs(found[0].value + 0.4) < 1e-9);
});

test('distingue un fractionnement 4 pour 1 d’une chute', () => {
    const points = calm(60).map((p, i) => (i < 30 ? { ...p, close: p.adjClose * 4 } : p));
    const [action] = corporateActions(points);
    assert.equal(action.week, points[30].week);
    assert.ok(Math.abs(action.factor - 4) < 1e-9);
    assert.equal(outliers(points).length, 0);
});

test('classe la série selon des règles simples', () => {
    const last = points => points.at(-1).week;
    const full = calm(60);
    assert.equal(assessSeries(series(full), last(full)).status, 'ready');
    assert.deepEqual(assessSeries(series(full), addWeeks(last(full), 2)).issues, ['LATE']);
    const short = calm(20);
    assert.equal(assessSeries(series(short), last(short)).status, 'insufficient');
});

test('la période commune est l’intersection des séries', () => {
    const a = { first: '2025-01-03', last: '2026-01-02' };
    const b = { first: '2025-06-06', last: '2026-02-06' };
    assert.deepEqual(commonPeriod([a, b]), { first: '2025-06-06', last: '2026-01-02', weeks: 31 });
    assert.equal(commonPeriod([a, { first: '2026-06-05', last: '2026-07-03' }]), null);
});
