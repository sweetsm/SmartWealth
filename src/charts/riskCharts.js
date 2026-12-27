import { svg } from '../ui/dom.js';
import { heat } from './fingerprintGeometry.js';
import { linear, ticks } from './scale.js';

// Rendement annualisé selon la volatilité. La droite relie le taux sans risque au portefeuille :
// un titre au-dessus a un meilleur rapport entre rendement et risque que le portefeuille.
export function riskReturn(result, { width, t, f }) {
    const narrow = width < 480;
    const [left, right, top, bottom] = [46, narrow ? 14 : 24, 18, 46];
    const height = narrow ? 320 : 400;
    const dots = [
        ...result.holdings.map(h => ({ name: h.symbol, symbol: h.symbol, x: h.volatility.value, y: h.annualized.value, r: 5 + 22 * Math.sqrt(h.weight), kind: 'asset' })),
        result.reference ? { name: result.benchmark, x: result.reference.volatility.value, y: result.reference.annualized.value, r: 6, kind: 'reference' } : null,
        { name: t.portfolioShort, x: result.portfolio.volatility.value, y: result.portfolio.annualized.value, r: 8, kind: 'portfolio' }
    ].filter(Boolean);
    const xMarks = ticks(0, Math.max(...dots.map(d => d.x)) * 1.1, narrow ? 4 : 5);
    const yMarks = ticks(Math.min(0, ...dots.map(d => d.y)), Math.max(...dots.map(d => d.y)) * 1.08, 5);
    const x = linear([0, xMarks.at(-1)], [left, width - right]);
    const y = linear([yMarks[0], yMarks.at(-1)], [height - bottom, top]);

    let line = null;
    if (result.riskFree !== null && result.portfolio.volatility.value > 0) {
        const slope = (result.portfolio.annualized.value - result.riskFree) / result.portfolio.volatility.value;
        const limit = slope > 0 ? Math.min(xMarks.at(-1), (yMarks.at(-1) - result.riskFree) / slope) : slope < 0 ? Math.min(xMarks.at(-1), (yMarks[0] - result.riskFree) / slope) : xMarks.at(-1);
        line = svg('line', { class: 'market-line', x1: x(0), y1: y(result.riskFree), x2: x(limit), y2: y(result.riskFree + slope * limit) });
    }

    // Pour chaque étiquette, la position qui recouvre le moins ce qui est déjà dessiné.
    const boxes = dots.map(d => ({ x0: x(d.x) - d.r, x1: x(d.x) + d.r, y0: y(d.y) - d.r, y1: y(d.y) + d.r }));
    const place = d => {
        const w = d.name.length * 8.2;
        const [cx, cy] = [x(d.x), y(d.y)];
        const options = [
            { tx: cx + d.r + 6, ty: cy + 5, anchor: 'start', x0: cx + d.r + 5, x1: cx + d.r + 6 + w },
            { tx: cx - d.r - 6, ty: cy + 5, anchor: 'end', x0: cx - d.r - 6 - w, x1: cx - d.r - 5 },
            { tx: cx, ty: cy - d.r - 7, anchor: 'middle', x0: cx - w / 2, x1: cx + w / 2 },
            { tx: cx, ty: cy + d.r + 17, anchor: 'middle', x0: cx - w / 2, x1: cx + w / 2 },
            { tx: cx - d.r - 4, ty: cy - d.r - 3, anchor: 'end', x0: cx - d.r - 4 - w, x1: cx - d.r - 4 },
            { tx: cx - d.r - 4, ty: cy + d.r + 14, anchor: 'end', x0: cx - d.r - 4 - w, x1: cx - d.r - 4 },
            { tx: cx + d.r + 4, ty: cy + d.r + 14, anchor: 'start', x0: cx + d.r + 4, x1: cx + d.r + 4 + w }
        ].map(o => ({ ...o, y0: o.ty - 13, y1: o.ty + 4 }));
        const overlap = o => boxes.reduce((sum, b) => sum + Math.max(0, Math.min(o.x1, b.x1) - Math.max(o.x0, b.x0)) * Math.max(0, Math.min(o.y1, b.y1) - Math.max(o.y0, b.y0)), 0)
            + (o.x0 < left || o.x1 > width || o.y1 > height - bottom + 6 ? 1e6 : 0);
        const free = options.reduce((best, o) => (overlap(o) < overlap(best) ? o : best));
        boxes.push(free);
        return svg('text', { class: 'dot-name', x: free.tx, y: free.ty, 'text-anchor': free.anchor }, d.name);
    };

    return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': t.riskReturnLabel },
        ...yMarks.map(m => svg('g', {}, svg('line', { class: m === 0 ? 'axis' : 'grid', x1: left, x2: width - right, y1: y(m), y2: y(m) }), svg('text', { class: 'tick', x: left - 8, y: y(m) + 4, 'text-anchor': 'end' }, f.wholePercent(m)))),
        ...xMarks.map(m => svg('text', { class: 'tick', x: x(m), y: height - bottom + 20, 'text-anchor': m === xMarks.at(-1) ? 'end' : 'middle' }, f.wholePercent(m))),
        svg('text', { class: 'axis-name', x: width - right, y: height - 6, 'text-anchor': 'end' }, t.axisVolatility),
        line,
        ...[...dots].sort((a, b) => b.r - a.r).map(d => svg('g', { class: `dot ${d.kind}`, 'data-symbol': d.symbol },
            svg('title', {}, `${d.name}${t.colon}${f.change(d.y)}, ${t.axisVolatility.toLowerCase()} ${f.percent(d.x)}`),
            svg('circle', { class: 'hit', cx: x(d.x), cy: y(d.y), r: Math.max(16, d.r) }),
            d.kind === 'portfolio' ? svg('rect', { class: 'mark', x: x(d.x) - 7, y: y(d.y) - 7, width: 14, height: 14, transform: `rotate(45 ${x(d.x)} ${y(d.y)})` }) : svg('circle', { class: 'mark', cx: x(d.x), cy: y(d.y), r: d.r }),
            place(d))));
}

// Du poids (trait) à la contribution au risque (point). L'écart est le message.
export function contributions(result, { width, t, f }) {
    const rows = [...result.holdings].sort((a, b) => (b.riskShare.value ?? 0) - (a.riskShare.value ?? 0));
    const row = 52;
    const top = 26;
    const height = top + rows.length * row + 24;
    const marks = ticks(Math.min(0, ...rows.map(h => h.riskShare.value ?? 0)), Math.max(...rows.flatMap(h => [h.weight, h.riskShare.value ?? 0])), width < 420 ? 3 : 4);
    const x = linear([marks[0], marks.at(-1)], [2, width - 22]);
    return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': t.contributionsLabel },
        ...marks.map((m, i) => svg('g', {}, svg('line', { class: m === 0 ? 'axis' : 'grid', x1: x(m), x2: x(m), y1: top - 8, y2: height - 24 }), svg('text', { class: 'tick', x: x(m), y: height - 6, 'text-anchor': i ? 'middle' : 'start' }, f.wholePercent(m)))),
        ...rows.map((h, i) => {
            const cy = top + i * row + 28;
            const share = h.riskShare.value;
            return svg('g', { class: 'contribution', 'data-symbol': h.symbol, '--heat': heat(share, h.weight).toFixed(3) },
                svg('rect', { class: 'hit', x: 0, y: cy - 28, width, height: row }),
                svg('text', { class: 'row-name', x: 10, y: cy - 13 }, h.symbol),
                svg('text', { class: 'row-value', x: width - 4, y: cy - 13, 'text-anchor': 'end' }, share === null ? f.percent(h.weight) : t.fromTo(f.percent(h.weight), f.percent(share))),
                share === null ? null : svg('line', { class: 'link', x1: x(h.weight), x2: x(share), y1: cy, y2: cy }),
                svg('line', { class: 'weight-mark', x1: x(h.weight), x2: x(h.weight), y1: cy - 8, y2: cy + 8 }),
                share === null ? null : svg('circle', { class: 'share-mark', cx: x(share), cy, r: 6.5 }));
        }));
}

// Autant de segments que de titres ; la partie pleine correspond aux titres effectifs.
export function effectiveRing(count, effective, label) {
    const R = 74;
    const segments = Array.from({ length: count }, (_, i) => {
        const fill = Math.min(1, Math.max(0, effective - i));
        const arc = portion => {
            const a = (i / count) * 2 * Math.PI - Math.PI / 2 + 0.03;
            const b = a + ((2 * Math.PI) / count - 0.06) * portion;
            const p = angle => `${(R * Math.cos(angle)).toFixed(2)},${(R * Math.sin(angle)).toFixed(2)}`;
            return `M${p(a)}A${R},${R} 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}`;
        };
        return [svg('path', { class: 'ring-track', d: arc(1) }), fill > 0 ? svg('path', { class: 'ring-fill', d: arc(fill) }) : null];
    });
    return svg('svg', { viewBox: '-90 -90 180 180', class: 'ring', role: 'img', 'aria-label': label }, ...segments.flat());
}
