import { API, HISTORY_WEEKS } from '../config.js';
import { latestCompleteWeek } from './calendar.js';
import { currencyOf } from './currency.js';
import { DataError, errorCodeFromResponse } from './errors.js';
import { parseWeeklyAdjusted, parseWeeklyFx } from './parse.js';

const CACHE_VERSION = 1;

export function createAlphaVantage({
    getKey,
    storage,
    fetch = globalThis.fetch.bind(globalThis),
    now = () => new Date(),
    wait = ms => new Promise(resolve => setTimeout(resolve, ms))
}) {
    let queue = Promise.resolve();
    let lastCall = -Infinity;
    let quotaReachedOn = null;
    let rejectedKey = null;
    const inFlight = new Map();
    const today = () => now().toISOString().slice(0, 10);

    // Une requête à la fois, espacée : la clé gratuite refuse les rafales.
    function enqueue(task) {
        const run = queue.then(async () => {
            const pause = lastCall + API.minIntervalMs - now().getTime();
            if (pause > 0) await wait(pause);
            lastCall = now().getTime();
            return task();
        });
        queue = run.catch(() => {});
        return run;
    }

    function countRequest() {
        const day = today();
        const usage = storage.get('sw2:usage');
        storage.set('sw2:usage', { day, count: usage?.day === day ? usage.count + 1 : 1 });
    }

    async function request(params, symbol) {
        const key = getKey();
        if (!key) throw new DataError('MISSING_KEY', symbol);
        if (key === rejectedKey) throw new DataError('INVALID_KEY', symbol);
        if (quotaReachedOn === today()) throw new DataError('RATE_LIMIT', symbol);
        countRequest();

        let body;
        try {
            const response = await fetch(`${API.url}?${new URLSearchParams({ ...params, apikey: key })}`, {
                signal: AbortSignal.timeout(API.timeoutMs)
            });
            if (!response.ok) throw new DataError('NETWORK', symbol);
            body = await response.json();
        } catch (error) {
            if (error instanceof DataError) throw error;
            // Une page HTML à la place des données : la connexion fonctionne, la réponse non.
            throw new DataError(error instanceof SyntaxError ? 'BAD_RESPONSE' : 'NETWORK', symbol);
        }

        const code = errorCodeFromResponse(body);
        if (code === 'INVALID_KEY') rejectedKey = key;
        if (code) throw new DataError(code, symbol);
        return body;
    }

    // Une seule reprise : la même réponse signale une rafale (passager) ou le quota du jour.
    // Si elle revient, on n'envoie plus rien jusqu'au lendemain.
    async function requestWithRetry(params, symbol) {
        try {
            return await enqueue(() => request(params, symbol));
        } catch (error) {
            if (!['RATE_LIMIT', 'NETWORK'].includes(error.code)) throw error;
            try {
                return await enqueue(() => request(params, symbol));
            } catch (second) {
                if (second.code === 'RATE_LIMIT') quotaReachedOn = today();
                throw second;
            }
        }
    }

    async function cached(id, load) {
        const name = `sw2:cache:${id}`;
        const entry = storage.get(name);
        const usable = entry?.version === CACHE_VERSION ? entry : null;
        const week = latestCompleteWeek(now());

        // Les cours hebdomadaires ne changent pas avant la fin de la semaine suivante.
        if (usable?.week === week) return { ...usable.series, fromCache: true, expired: false };
        if (inFlight.has(id)) return inFlight.get(id);

        const job = load()
            .then(series => {
                storage.set(name, { version: CACHE_VERSION, week, series });
                return { ...series, fromCache: false, expired: false };
            })
            .catch(error => {
                // Anciens cours réels, signalés comme périmés. Jamais de cours simulés.
                if (usable && ['RATE_LIMIT', 'NETWORK'].includes(error.code)) {
                    return { ...usable.series, fromCache: true, expired: true };
                }
                throw error;
            })
            .finally(() => inFlight.delete(id));
        inFlight.set(id, job);
        return job;
    }

    const describe = (parsed, fields) => ({
        ...fields,
        source: 'alphavantage',
        fetchedAt: now().toISOString(),
        dropped: parsed.dropped,
        points: parsed.points.slice(-HISTORY_WEEKS)
    });

    return {
        mode: 'live',
        benchmark: API.benchmark,

        async getSeries(symbol) {
            const currency = currencyOf(symbol);
            if (!currency) throw new DataError('UNSUPPORTED_MARKET', symbol);
            return cached(symbol, async () => {
                const body = await requestWithRetry({ function: 'TIME_SERIES_WEEKLY_ADJUSTED', symbol }, symbol);
                return describe(parseWeeklyAdjusted(body, symbol, now()), {
                    symbol, name: symbol, currency, kind: symbol === API.benchmark ? 'benchmark' : 'asset'
                });
            });
        },

        async getFx(from, to) {
            const pair = `${from}/${to}`;
            return cached(pair, async () => {
                const body = await requestWithRetry({ function: 'FX_WEEKLY', from_symbol: from, to_symbol: to }, pair);
                return describe(parseWeeklyFx(body, pair, now()), {
                    symbol: pair, name: pair, currency: to, kind: 'fx'
                });
            });
        },

        requestsToday() {
            const usage = storage.get('sw2:usage');
            return usage?.day === today() ? usage.count : 0;
        }
    };
}
