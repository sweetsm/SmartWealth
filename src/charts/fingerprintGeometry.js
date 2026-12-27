// Géométrie de l'empreinte, sans DOM, pour pouvoir la tester.
// Angle d'un pétale = poids. Surface = contribution au risque. Le rayon s'en déduit :
// surface = angle x (R² - r²) / 2, donc R² = r² + k x (risque / poids).
const TAU = 2 * Math.PI;
const GAP = 0.022;

const ratio = ({ riskShare, weight }) => (riskShare.value === null ? null : weight > 0 ? Math.max(0, riskShare.value) / weight : 0);

// Le plus grand rapport risque / poids. Deux empreintes comparées doivent partager cette échelle.
export const fullScale = (...groups) => Math.max(1.6, ...groups.flat().map(h => ratio(h) ?? 1));

export function petals(holdings, inner, outer, scale = fullScale(holdings)) {
    const ratios = holdings.map(ratio);
    const k = (outer ** 2 - inner ** 2) / scale;
    const radius = r => Math.sqrt(inner ** 2 + k * r);
    const usable = TAU - GAP * holdings.length;
    let angle = -Math.PI / 2;
    const shapes = holdings.map((h, i) => {
        const start = angle + GAP / 2;
        const end = start + usable * h.weight;
        angle = end + GAP / 2;
        return {
            symbol: h.symbol, start, end, middle: (start + end) / 2,
            ratio: ratios[i], radius: radius(ratios[i] ?? 1), volatility: h.volatility.value ?? 0
        };
    });
    return { shapes, neutral: radius(1), inner };
}

// 0 si le risque ne dépasse pas le poids, 1 s'il le dépasse de moitié ou plus.
export const heat = (share, weight) => (share === null || !(weight > 0) ? 0 : Math.min(1, Math.max(0, (share / weight - 1) / 0.5)));

export function petalArea({ start, end, radius }, inner) {
    return ((end - start) * (radius ** 2 - inner ** 2)) / 2;
}

const at = (angle, r) => `${(r * Math.cos(angle)).toFixed(1)},${(r * Math.sin(angle)).toFixed(1)}`;

export function petalOutline({ start, end, radius }, inner) {
    const large = end - start > Math.PI ? 1 : 0;
    return `M${at(start, inner)}L${at(start, radius)}A${radius.toFixed(1)},${radius.toFixed(1)} 0 ${large} 1 ${at(end, radius)}`
        + `L${at(end, inner)}A${inner.toFixed(1)},${inner.toFixed(1)} 0 ${large} 0 ${at(start, inner)}Z`;
}

// Traits gravés. Leur ondulation augmente avec la volatilité du titre ; un titre calme donne des arcs lisses.
export function engraving({ start, end, radius, volatility }, inner, spacing) {
    const amplitude = Math.min(volatility * 11, 7);
    let path = '';
    for (let r = inner + spacing / 2, ridge = 0; r < radius - 1; r += spacing, ridge++) {
        const length = (end - start) * r;
        const steps = Math.max(6, Math.round(length / 3.5));
        const waves = Math.max(1, Math.round(((end - start) * radius) / 34));
        for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const taper = Math.min(1, Math.sin(Math.PI * u) * 3);
            const swing = amplitude * taper * Math.sin(TAU * waves * u + ridge * 0.42);
            const bounded = Math.min(radius, Math.max(inner, r + swing));
            path += (s ? 'L' : 'M') + at(start + (end - start) * u, bounded);
        }
    }
    return path;
}

// Liens du cœur : plus deux titres sont corrélés, plus le faisceau compte de fils.
export function chords(shapes, matrix, inner) {
    if (!matrix) return [];
    const links = [];
    for (let i = 1; i < shapes.length; i++) {
        for (let j = 0; j < i; j++) {
            const value = matrix[i][j];
            if (value === null) continue;
            const threads = Math.round(Math.abs(value) * 10);
            let path = '';
            for (let k = 0; k < threads; k++) {
                const offset = (k - (threads - 1) / 2) * 0.035;
                path += `M${at(shapes[i].middle + offset, inner - 5)}Q${at(shapes[i].middle - offset, 0)} ${at(shapes[j].middle - offset, inner - 5)}`;
            }
            links.push({ a: shapes[i].symbol, b: shapes[j].symbol, value, path });
        }
    }
    return links;
}
