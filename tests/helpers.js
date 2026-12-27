import { addWeeks } from '../src/data/calendar.js';

// Série fabriquée à partir de rendements hebdomadaires choisis.
export function fromReturns(symbol, returns, { currency = 'USD', kind = 'asset', start = '2024-01-05', first = 100 } = {}) {
    let price = first;
    const points = [0, ...returns].map((r, i) => {
        price *= 1 + r;
        return { week: addWeeks(start, i), close: price, adjClose: price, dividend: 0 };
    });
    return { symbol, name: symbol, currency, kind, source: 'test', points, dropped: { invalid: 0, duplicate: 0, incomplete: 0 }, expired: false };
}

export const repeat = (pattern, count) => Array.from({ length: count }, (_, i) => pattern[i % pattern.length]);
export const near = (a, b, tolerance = 1e-9) => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b));
