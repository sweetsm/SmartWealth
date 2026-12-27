import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currencyOf } from '../src/data/currency.js';
import { errorCodeFromResponse } from '../src/data/errors.js';
import { parseWeeklyAdjusted, parseWeeklyFx, toWeekly } from '../src/data/parse.js';

const NOW = new Date('2026-12-23T12:00:00Z');
const bar = (close, adjusted) => ({ '4. close': close, '5. adjusted close': adjusted, '7. dividend amount': '0.0000' });

test('lit la réponse hebdomadaire, dans l’ordre, sans la semaine en cours', () => {
    const body = { 'Weekly Adjusted Time Series': { '2026-12-22': bar('12', '12'), '2026-12-18': bar('11', '11'), '2026-12-11': bar('10', '9.9') } };
    const { points, dropped } = parseWeeklyAdjusted(body, 'X', NOW);
    assert.deepEqual(points.map(p => p.week), ['2026-12-11', '2026-12-18']);
    assert.equal(points[0].adjClose, 9.9);
    assert.equal(dropped.incomplete, 1);
});

test('compte les lignes invalides et les doublons', () => {
    const row = (date, close) => ({ date, close, adjClose: close, dividend: 0 });
    const { points, dropped } = toWeekly([row('2026-12-04', 10), row('2026-12-04', 11), row('2026-12-11', NaN), row('2026-12-18', 0)], NOW);
    assert.equal(points.length, 1);
    assert.deepEqual(dropped, { invalid: 2, duplicate: 1, incomplete: 0 });
});

test('aligne une action et une devise sur la même semaine fériée', () => {
    const now = new Date('2026-07-10T12:00:00Z');
    const stock = parseWeeklyAdjusted({ 'Weekly Adjusted Time Series': { '2026-07-02': bar('289.52', '285.49') } }, 'IBM', now);
    const fx = parseWeeklyFx({ 'Time Series FX (Weekly)': { '2026-07-03': { '4. close': '1.14350' } } }, 'EUR/USD', now);
    assert.equal(stock.points[0].week, fx.points[0].week);
});

test('une réponse sans cours lève une erreur explicite', () => {
    assert.throws(() => parseWeeklyAdjusted({}, 'X', NOW), { code: 'BAD_RESPONSE' });
    assert.throws(() => parseWeeklyAdjusted({ 'Weekly Adjusted Time Series': {} }, 'X', NOW), { code: 'NO_DATA' });
});

test('reconnaît les erreurs envoyées avec un code 200', () => {
    assert.equal(errorCodeFromResponse({ Information: 'Please consider spreading out your free API requests (1 request per second). premium plans … (25 requests per day), unlock all premium endpoints' }), 'RATE_LIMIT');
    assert.equal(errorCodeFromResponse({ Information: 'Thank you! This is a premium endpoint.' }), 'PREMIUM_ONLY');
    assert.equal(errorCodeFromResponse({ 'Error Message': 'Invalid API call.' }), 'UNKNOWN_SYMBOL');
    assert.equal(errorCodeFromResponse({ 'Error Message': 'the parameter apikey is invalid or missing.' }), 'INVALID_KEY');
    assert.equal(errorCodeFromResponse(null), 'BAD_RESPONSE');
    assert.equal(errorCodeFromResponse({ 'Weekly Adjusted Time Series': {} }), null);
});

test('déduit la devise, ou refuse la place boursière', () => {
    assert.equal(currencyOf('AAPL'), 'USD');
    assert.equal(currencyOf('BRK.B'), 'USD');
    assert.equal(currencyOf('SHOP.TRT'), 'CAD');
    assert.equal(currencyOf('TSCO.LON'), null);
});
