import { STRESS } from '../config.js';
import { weeksBetween } from '../data/calendar.js';
import { known } from '../analytics/metrics.js';

export const CALM = Object.freeze({ market: 0, symbol: null, own: 0, currency: 0 });

const inside = (value, { min, max }) => Number.isFinite(value) && value >= min - 1e-12 && value <= max + 1e-12;

export function validShock({ market, own, currency }) {
    return inside(market, STRESS.market) && inside(own, STRESS.own) && inside(currency, STRESS.currency);
}

export const isCalm = shock => shock.market === 0 && shock.currency === 0 && (shock.own === 0 || shock.symbol === null);

// Projection conditionnelle : ce que donneraient les bêtas passés si le choc se produisait d'un coup.
// Titre : (1 + bêta x marché + choc propre) x (1 + devise) - 1, sans descendre sous -100 %.
// Le choc de devise ne touche que les titres cotés dans une autre devise que celle d'analyse.
export function stress(result, shock) {
    if (!validShock(shock)) throw new RangeError('INVALID_SHOCK');
    if (shock.market !== 0) {
        const missing = [result.relative.beta, ...result.relative.betas].find(b => b.value === null);
        if (missing) return missing;
    }
    const effects = result.holdings.map((h, i) => {
        const local = (shock.market === 0 ? 0 : result.relative.betas[i].value * shock.market) + (h.symbol === shock.symbol ? shock.own : 0);
        const foreign = h.currency === result.base ? 0 : shock.currency;
        const change = Math.max(-1, (1 + local) * (1 + foreign) - 1);
        return { symbol: h.symbol, weight: h.weight, change, effect: h.weight * change };
    });
    // Incertitude de la pente seulement : les événements propres aux titres n'y sont pas.
    const slope = shock.market === 0 ? 0 : result.relative.beta.standardError;
    return known(effects.reduce((total, e) => total + e.effect, 0), {
        effects, margin: 1.96 * slope * Math.abs(shock.market)
    });
}

// Pire intervalle d'une durée donnée, sur des semaines réellement observées.
export function worstWindow(weeks, path, span) {
    const at = new Map(weeks.map((w, i) => [w, i]));
    let worst = null;
    weeks.forEach((start, i) => {
        for (let j = i + 1; j < weeks.length; j++) {
            const length = weeksBetween(start, weeks[j]);
            if (length > span) break;
            if (length < span || path[i] === null || path[j] === null) continue;
            const value = path[j] / path[i] - 1;
            if (worst === null || value < worst.value) worst = { start, end: weeks[j], value };
        }
    });
    return worst && { ...worst, from: at.get(worst.start), to: at.get(worst.end) };
}

// Simulation historique : les deux portefeuilles pendant les pires semaines de l'indice, ou du portefeuille initial sans indice.
export function replay(initial, scenario, span) {
    const guide = initial.referencePath ?? initial.path;
    const window = worstWindow(initial.weeks, guide, span);
    if (!window) return null;
    const over = path => path[window.to] / path[window.from] - 1;
    return {
        span, start: window.start, end: window.end, guide: initial.referencePath ? 'index' : 'portfolio',
        index: initial.referencePath ? window.value : null, initial: over(initial.path), scenario: over(scenario.path)
    };
}
