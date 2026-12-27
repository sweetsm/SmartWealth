// Statistiques d'échantillon : division par n - 1.

export const ZERO = 1e-12;

export function mean(values) {
    return values.reduce((total, v) => total + v, 0) / values.length;
}

export function covariance(a, b) {
    if (a.length !== b.length) throw new RangeError('Séries de longueurs différentes');
    if (a.length < 2) return NaN;
    const ma = mean(a);
    const mb = mean(b);
    return a.reduce((total, v, i) => total + (v - ma) * (b[i] - mb), 0) / (a.length - 1);
}

export function deviation(values) {
    return Math.sqrt(covariance(values, values));
}

// null si une des séries ne varie pas : la corrélation n'est alors pas définie.
export function correlation(a, b) {
    const sa = deviation(a);
    const sb = deviation(b);
    if (!(sa > ZERO && sb > ZERO)) return null;
    return Math.min(1, Math.max(-1, covariance(a, b) / (sa * sb)));
}
