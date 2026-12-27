import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAlphaVantage } from '../src/data/alphaVantage.js';
import { loadPortfolioData } from '../src/data/loadPortfolioData.js';
import { createKeyStore, safeStorage } from '../src/data/storage.js';

const LIMIT = { Information: 'We have detected your API key as SECRET123 and our standard limit is 25 requests per day.' };
const PRICES = { 'Weekly Adjusted Time Series': { '2026-12-18': { '4. close': '10', '5. adjusted close': '10', '7. dividend amount': '0' } } };

function memory() {
    const map = new Map();
    return { map, getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
}

function setup(responses, { key = 'SECRET123', start = '2026-12-23T12:00:00Z' } = {}) {
    const raw = memory();
    const clock = { ms: Date.parse(start) };
    const calls = [];
    const client = createAlphaVantage({
        getKey: () => key,
        storage: safeStorage(raw),
        now: () => new Date(clock.ms),
        wait: async ms => { clock.ms += ms; },
        fetch: async url => {
            calls.push({ url, at: clock.ms });
            const next = responses.length > 1 ? responses.shift() : responses[0];
            if (next instanceof Error) throw next;
            return { ok: true, json: async () => next };
        }
    });
    return { client, calls, clock, raw };
}

test('une série en cache ne coûte aucune requête avant la semaine suivante', async () => {
    const { client, calls, clock } = setup([PRICES]);
    await client.getSeries('IBM');
    assert.equal((await client.getSeries('IBM')).fromCache, true);
    assert.equal(calls.length, 1);
    clock.ms = Date.parse('2026-12-26T12:00:00Z');
    await client.getSeries('IBM');
    assert.equal(calls.length, 2);
});

test('deux demandes simultanées partagent la même requête', async () => {
    const { client, calls } = setup([PRICES]);
    await Promise.all([client.getSeries('IBM'), client.getSeries('IBM')]);
    assert.equal(calls.length, 1);
});

test('les requêtes sont espacées d’au moins 1,5 seconde', async () => {
    const { client, calls } = setup([PRICES]);
    await Promise.all(['IBM', 'AAPL', 'SPY'].map(s => client.getSeries(s)));
    assert.ok(calls[1].at - calls[0].at >= 1500 && calls[2].at - calls[1].at >= 1500);
});

test('une rafale refusée est reprise une fois', async () => {
    const { client, calls } = setup([LIMIT, PRICES]);
    assert.equal((await client.getSeries('IBM')).points.length, 1);
    assert.equal(calls.length, 2);
});

test('quota atteint : erreur claire, puis plus aucun envoi ce jour-là', async () => {
    const { client, calls } = setup([LIMIT]);
    await assert.rejects(client.getSeries('IBM'), { code: 'RATE_LIMIT' });
    await assert.rejects(client.getSeries('AAPL'), { code: 'RATE_LIMIT' });
    assert.equal(calls.length, 2);
});

test('si la mise à jour échoue, les anciens cours réels sont gardés et signalés', async () => {
    const { client, clock } = setup([PRICES, new TypeError('offline')]);
    await client.getSeries('IBM');
    clock.ms = Date.parse('2026-12-28T12:00:00Z');
    const series = await client.getSeries('IBM');
    assert.equal(series.expired, true);
    assert.equal(series.source, 'alphavantage');
});

test('la clé n’apparaît ni dans les erreurs ni dans le cache', async () => {
    const { client, raw } = setup([LIMIT]);
    const error = await client.getSeries('IBM').catch(e => e);
    assert.ok(!`${error.message}${error.stack}`.includes('SECRET123'));
    assert.ok(![...raw.map.values()].join().includes('SECRET123'));
});

test('sans clé, aucune requête n’est envoyée', async () => {
    const { client, calls } = setup([PRICES], { key: null });
    await assert.rejects(client.getSeries('IBM'), { code: 'MISSING_KEY' });
    assert.equal(calls.length, 0);
});

test('une panne réelle ne fait jamais apparaître de données simulées', async () => {
    const { client } = setup([new TypeError('offline')]);
    const { series, errors } = await loadPortfolioData(client, ['IBM'], 'USD');
    assert.equal(series.length, 0);
    assert.deepEqual(errors.map(e => e.code), ['NETWORK', 'NETWORK']);
});

test('une clé refusée n’est essayée qu’une fois', async () => {
    const { client, calls } = setup([{ 'Error Message': 'the parameter apikey is invalid or missing.' }]);
    const { errors } = await loadPortfolioData(client, ['IBM', 'AAPL'], 'USD');
    assert.ok(errors.every(e => e.code === 'INVALID_KEY'));
    assert.equal(calls.length, 1);
});

test('la clé reste dans l’onglet, sauf demande contraire', () => {
    const session = memory();
    const local = memory();
    const keys = createKeyStore(safeStorage(session), safeStorage(local));
    keys.save('abc', false);
    assert.equal(local.map.size, 0);
    assert.equal(keys.isRemembered(), false);
    assert.equal(keys.get(), 'abc');
    keys.save('def', true);
    assert.equal(session.map.size, 0);
    assert.equal(keys.isRemembered(), true);
    keys.clear();
    assert.equal(keys.get(), null);
});

test('réponse illisible et coupure réseau sont distinguées', async () => {
    const html = setup([new SyntaxError('Unexpected token <')]);
    await assert.rejects(html.client.getSeries('IBM'), { code: 'BAD_RESPONSE' });
    assert.equal(html.calls.length, 1, 'une réponse illisible n’est pas redemandée');
    await assert.rejects(setup([new TypeError('Failed to fetch')]).client.getSeries('IBM'), { code: 'NETWORK' });
});
