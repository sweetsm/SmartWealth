import { QUALITY } from '../config.js';
import { addWeeks, weeksBetween } from '../data/calendar.js';

function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function missingWeeks(points) {
    const missing = [];
    for (let i = 1; i < points.length; i++) {
        const gap = weeksBetween(points[i - 1].week, points[i].week);
        for (let k = 1; k < gap; k++) missing.push(addWeeks(points[i - 1].week, k));
    }
    return missing;
}

// Rendements entre deux semaines consécutives seulement.
export function weeklyReturns(points) {
    const returns = [];
    for (let i = 1; i < points.length; i++) {
        if (weeksBetween(points[i - 1].week, points[i].week) !== 1) continue;
        returns.push({ week: points[i].week, value: points[i].adjClose / points[i - 1].adjClose - 1 });
    }
    return returns;
}

// Écart absolu médian : contrairement à l'écart type, il n'est pas gonflé par l'anomalie cherchée.
export function outliers(points) {
    const returns = weeklyReturns(points);
    if (returns.length < 10) return [];
    const center = median(returns.map(r => r.value));
    const mad = 1.4826 * median(returns.map(r => Math.abs(r.value - center)));
    const limit = Math.max(QUALITY.outlierFloor, QUALITY.outlierMads * mad);
    return returns.filter(r => Math.abs(r.value - center) > limit);
}

// Le cours brut saute, le cours ajusté non : fractionnement ou dividende exceptionnel.
export function corporateActions(points) {
    const found = [];
    for (let i = 1; i < points.length; i++) {
        const before = points[i - 1].adjClose / points[i - 1].close;
        const after = points[i].adjClose / points[i].close;
        if (Math.abs(after / before - 1) > QUALITY.corporateActionJump) {
            found.push({ week: points[i].week, factor: after / before });
        }
    }
    return found;
}

export function assessSeries(series, expectedWeek) {
    const { points } = series;
    const first = points[0].week;
    const last = points.at(-1).week;
    const missing = missingWeeks(points);
    const expected = weeksBetween(first, last) + 1;
    const lateWeeks = Math.max(0, weeksBetween(last, expectedWeek));

    const report = {
        symbol: series.symbol,
        first, last, expected,
        weeks: points.length,
        completeness: points.length / expected,
        missing,
        outliers: outliers(points),
        corporateActions: corporateActions(points),
        dropped: series.dropped,
        lateWeeks,
        expired: series.expired
    };

    const issues = [];
    if (report.weeks < QUALITY.minWeeks) issues.push('SHORT_HISTORY');
    if (missing.length > 0) issues.push('MISSING_WEEKS');
    if (lateWeeks > 0) issues.push('LATE');
    if (report.outliers.length > 0) issues.push('OUTLIERS');
    if (series.dropped.invalid + series.dropped.duplicate > 0) issues.push('DROPPED_ROWS');

    const status = issues.includes('SHORT_HISTORY') ? 'insufficient' : issues.length > 0 ? 'review' : 'ready';
    return { ...report, issues, status };
}

// Période couverte par toutes les séries : seule base honnête pour les comparer.
export function commonPeriod(reports) {
    if (reports.length === 0) return null;
    const first = reports.map(r => r.first).sort().at(-1);
    const last = reports.map(r => r.last).sort()[0];
    return first <= last ? { first, last, weeks: weeksBetween(first, last) + 1 } : null;
}
