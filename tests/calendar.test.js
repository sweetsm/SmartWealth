import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addWeeks, isIsoDate, latestCompleteWeek, weekEnding, weeksBetween } from '../src/data/calendar.js';

test('une semaine fériée datée du jeudi rejoint la semaine du vendredi', () => {
    assert.equal(weekEnding('2026-07-02'), '2026-07-03');
    assert.equal(weekEnding('2026-07-03'), '2026-07-03');
    assert.equal(weekEnding('2026-12-24'), '2026-12-25');
});

test('la clé de semaine passe correctement une fin d’année', () => {
    assert.equal(weekEnding('2025-12-31'), '2026-01-02');
    assert.equal(addWeeks('2025-12-26', 1), '2026-01-02');
    assert.equal(weeksBetween('2025-12-26', '2026-01-09'), 2);
});

test('la semaine en cours est exclue jusqu’au samedi', () => {
    assert.equal(latestCompleteWeek(new Date('2026-12-23T15:00:00Z')), '2026-12-18');
    assert.equal(latestCompleteWeek(new Date('2026-12-25T23:00:00Z')), '2026-12-18');
    assert.equal(latestCompleteWeek(new Date('2026-12-26T01:00:00Z')), '2026-12-25');
    assert.equal(latestCompleteWeek(new Date('2026-12-27T12:00:00Z')), '2026-12-25');
});

test('les dates impossibles sont refusées', () => {
    assert.equal(isIsoDate('2026-02-30'), false);
    assert.equal(isIsoDate('24/12/2026'), false);
    assert.equal(isIsoDate(undefined), false);
});
