// Modifications de poids. Chaque fonction renvoie un nouveau tableau dont la somme vaut 1.
const clamp = value => Math.min(1, Math.max(0, value));

function exact(weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    return weights.map(w => w / total);
}

// Les autres titres gardent leurs proportions entre eux.
export function setWeight(weights, index, value) {
    if (weights.length === 1) return [1];
    const target = clamp(value);
    const others = 1 - weights[index];
    return exact(weights.map((w, i) => {
        if (i === index) return target;
        return others > 1e-12 ? (w / others) * (1 - target) : (1 - target) / (weights.length - 1);
    }));
}

// Déplace la frontière entre deux titres : ce que l'un gagne, l'autre le perd. Les autres ne bougent pas.
export function transfer(weights, from, to, amount) {
    const moved = Math.min(weights[from], Math.max(-weights[to], amount));
    return exact(weights.map((w, i) => (i === from ? w - moved : i === to ? w + moved : w)).map(clamp));
}

export const equalWeights = count => Array(count).fill(1 / count);

export const sameWeights = (a, b) => a.length === b.length && a.every((w, i) => Math.abs(w - b[i]) < 5e-7);

// Part du portefeuille à déplacer pour passer de l'un à l'autre (achats seulement).
export const turnover = (a, b) => a.reduce((total, w, i) => total + Math.abs(w - b[i]), 0) / 2;
