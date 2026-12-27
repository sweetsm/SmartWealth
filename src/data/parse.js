import { isIsoDate, latestCompleteWeek, weekEnding } from './calendar.js';
import { DataError } from './errors.js';

// Trie, écarte les lignes invalides et la semaine en cours, garde un point par semaine.
// Tout ce qui est écarté est compté, pour la section Qualité des données.
export function toWeekly(rows, now) {
    const lastWeek = latestCompleteWeek(now);
    const byWeek = new Map();
    const dropped = { invalid: 0, duplicate: 0, incomplete: 0 };

    const valid = rows.filter(row => {
        const ok = isIsoDate(row.date) && [row.close, row.adjClose].every(v => Number.isFinite(v) && v > 0);
        if (!ok) dropped.invalid++;
        return ok;
    });
    valid.sort((a, b) => a.date.localeCompare(b.date));

    for (const row of valid) {
        const week = weekEnding(row.date);
        if (week > lastWeek) {
            dropped.incomplete++;
            continue;
        }
        if (byWeek.has(week)) dropped.duplicate++;
        byWeek.set(week, { week, ...row });
    }
    return { points: [...byWeek.values()], dropped };
}

export function parseWeeklyAdjusted(body, symbol, now) {
    const raw = body['Weekly Adjusted Time Series'];
    if (!raw) throw new DataError('BAD_RESPONSE', symbol);
    const rows = Object.entries(raw).map(([date, v]) => ({
        date,
        close: Number(v['4. close']),
        adjClose: Number(v['5. adjusted close']),
        dividend: Number(v['7. dividend amount']) || 0
    }));
    return withPoints(toWeekly(rows, now), symbol);
}

export function parseWeeklyFx(body, pair, now) {
    const key = Object.keys(body).find(k => k.startsWith('Time Series FX'));
    if (!key) throw new DataError('BAD_RESPONSE', pair);
    const rows = Object.entries(body[key]).map(([date, v]) => {
        const close = Number(v['4. close']);
        return { date, close, adjClose: close, dividend: 0 };
    });
    return withPoints(toWeekly(rows, now), pair);
}

function withPoints(result, symbol) {
    if (result.points.length === 0) throw new DataError('NO_DATA', symbol);
    return result;
}
