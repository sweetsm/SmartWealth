import { weeksBetween } from '../data/calendar.js';

// Cours ajusté converti dans la devise d'analyse, par semaine.
// La conversion précède le calcul des rendements : (1 + r local) x (1 + r change) - 1.
export function convertedLevels(series, fx) {
    const rates = fx && new Map(fx.points.map(p => [p.week, p.adjClose]));
    const levels = new Map();
    for (const point of series.points) {
        const rate = rates ? rates.get(point.week) : 1;
        if (rate !== undefined) levels.set(point.week, point.adjClose * rate);
    }
    return levels;
}

// Semaines où toutes les séries ont un cours.
export function commonWeeks(levelMaps) {
    if (levelMaps.length === 0) return [];
    const [first, ...others] = levelMaps;
    return [...first.keys()].filter(week => others.every(m => m.has(week))).sort();
}

// Rendements entre semaines communes successives. Après une semaine manquante, le rendement
// couvre plusieurs semaines : il compte dans la performance, pas dans la volatilité.
export function periodReturns(levels, weeks) {
    return weeks.slice(1).map((week, i) => levels.get(week) / levels.get(weeks[i]) - 1);
}

export function periodLengths(weeks) {
    return weeks.slice(1).map((week, i) => weeksBetween(weeks[i], week));
}
