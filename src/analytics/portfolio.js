import { ZERO } from './stats.js';

const TOLERANCE = 1e-9;

export function validateWeights(weights) {
    if (weights.length === 0) return 'EMPTY';
    if (weights.some(w => typeof w !== 'number' || !Number.isFinite(w))) return 'NOT_A_NUMBER';
    if (weights.some(w => w < 0)) return 'NEGATIVE';
    if (Math.abs(weights.reduce((a, b) => a + b, 0) - 1) > TOLERANCE) return 'SUM_NOT_ONE';
    return null;
}

export function weightsFromValues(values) {
    const total = values.reduce((a, b) => a + b, 0);
    return values.map(v => v / total);
}

// Valeur du portefeuille, 1 au départ. Entre deux rééquilibrages, les poids dérivent avec les cours.
// Les échéances sont fixées depuis le début (13, 26, 39...). Si la semaine prévue manque, le rééquilibrage
// a lieu à la semaine disponible suivante, sans décaler les échéances d'après.
export function simulate(weights, assetReturns, lengths, rebalanceEvery) {
    const problem = validateWeights(weights);
    if (problem) throw new RangeError(`INVALID_WEIGHTS: ${problem}`);

    const path = [1];
    let holdings = [...weights];
    const rebalances = [];
    let elapsed = 0;
    let done = 0;
    for (let t = 0; t < lengths.length; t++) {
        holdings = holdings.map((h, i) => h * (1 + assetReturns[i][t]));
        const value = holdings.reduce((a, b) => a + b, 0);
        path.push(value);
        elapsed += lengths[t];
        const due = Math.floor(elapsed / rebalanceEvery);
        if (due > done) {
            holdings = weights.map(w => w * value);
            rebalances.push(t + 1);
            done = due;
        }
    }
    return { path, rebalances };
}

// Part de chaque titre dans la variance du portefeuille à poids fixes. Le total vaut 1.
export function riskContributions(weights, covarianceMatrix) {
    const marginal = covarianceMatrix.map(row => row.reduce((total, c, j) => total + c * weights[j], 0));
    const variance = weights.reduce((total, w, i) => total + w * marginal[i], 0);
    if (!(Math.sqrt(Math.max(variance, 0)) > ZERO)) return { variance, shares: null };
    return { variance, shares: weights.map((w, i) => (w * marginal[i]) / variance) };
}
