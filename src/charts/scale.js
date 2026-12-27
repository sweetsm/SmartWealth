export function linear([d0, d1], [r0, r1]) {
    const span = d1 - d0 || 1;
    const scale = value => r0 + ((value - d0) / span) * (r1 - r0);
    scale.invert = pixel => d0 + ((pixel - r0) / (r1 - r0)) * span;
    return scale;
}

// Graduations rondes (1, 2, 2,5 ou 5 fois une puissance de 10) qui couvrent l'intervalle.
export function ticks(min, max, count = 5) {
    const raw = (max - min || Math.abs(max) || 1) / count;
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(k => k * power).find(s => s >= raw * 0.999);
    const from = Math.floor(min / step + 1e-9);
    const to = Math.ceil(max / step - 1e-9);
    return Array.from({ length: to - from + 1 }, (_, i) => Number(((from + i) * step).toPrecision(12)));
}

// Une valeur absente coupe la ligne : rien n'est interpolé.
export function linePath(points) {
    let pen = 'M';
    return points.map(p => {
        if (!p) { pen = 'M'; return ''; }
        const step = `${pen}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
        pen = 'L';
        return step;
    }).join('');
}

// Écarte des étiquettes trop proches, en gardant leur ordre.
export function spreadLabels(items, gap, min, max) {
    const sorted = [...items].sort((a, b) => a.y - b.y);
    sorted.forEach((item, i) => { item.y = Math.max(item.y, i ? sorted[i - 1].y + gap : min); });
    for (let i = sorted.length - 1; i >= 0; i--) {
        sorted[i].y = Math.min(sorted[i].y, i === sorted.length - 1 ? max : sorted[i + 1].y - gap);
    }
    return items;
}
