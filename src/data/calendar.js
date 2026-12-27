const DAY = 86400000;

function toUtc(isoDate) {
    const [y, m, d] = isoDate.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
}

function toIso(ms) {
    return new Date(ms).toISOString().slice(0, 10);
}

export function isIsoDate(text) {
    return typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && toIso(toUtc(text)) === text;
}

// Vendredi de la semaine (lundi à dimanche). Une semaine fériée datée du jeudi
// reçoit donc la même clé que les autres.
export function weekEnding(isoDate) {
    const ms = toUtc(isoDate);
    const mondayBased = (new Date(ms).getUTCDay() + 6) % 7;
    return toIso(ms + (4 - mondayBased) * DAY);
}

export function addWeeks(week, count) {
    return toIso(toUtc(week) + count * 7 * DAY);
}

export function weeksBetween(first, last) {
    return Math.round((toUtc(last) - toUtc(first)) / (7 * DAY));
}

// Dernière semaine terminée : le vendredi doit être passé.
export function latestCompleteWeek(now) {
    const today = now.toISOString().slice(0, 10);
    const week = weekEnding(today);
    return today > week ? week : addWeeks(week, -1);
}
