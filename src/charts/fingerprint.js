import { svg } from '../ui/dom.js';
import { chords, engraving, heat, petalOutline, petals } from './fingerprintGeometry.js';

// scale : échelle partagée entre deux empreintes. handles : textes des poignées, si les frontières se déplacent.
export function fingerprint(result, size, label, f, { scale, handles } = {}) {
    const compact = size < 420;
    const outer = size / 2 - (compact ? 44 : 58);
    const inner = outer * 0.38;
    const { shapes, neutral } = petals(result.holdings, inner, outer, scale);
    const half = size / 2;

    const petalNodes = shapes.map(p => svg('g', { class: 'petal', 'data-symbol': p.symbol, '--heat': heat(p.ratio, 1).toFixed(3) },
        svg('path', { class: 'petal-fill', d: petalOutline(p, inner) }),
        svg('path', { class: 'petal-lines', d: engraving(p, inner, compact ? 3.4 : 4.2) }),
        svg('path', { class: 'petal-edge', d: petalOutline(p, inner) })));

    const links = chords(shapes, result.correlation, inner).map(c =>
        svg('path', { class: c.value < 0 ? 'chord negative' : 'chord', d: c.path, 'data-pair': `${c.a} ${c.b}` }));

    const names = shapes.map(p => {
        const r = Math.max(p.radius, neutral) + 14;
        const x = r * Math.cos(p.middle);
        const y = r * Math.sin(p.middle);
        const anchor = Math.abs(Math.cos(p.middle)) < 0.35 ? 'middle' : x > 0 ? 'start' : 'end';
        const shift = Math.abs(Math.cos(p.middle)) < 0.35 ? (y > 0 ? 12 : -14) : 0;
        const tooThin = p.end - p.start < (handles ? 0.05 : 0.12);
        return tooThin ? null : svg('text', { class: 'petal-name', 'data-symbol': p.symbol, x, y: y + shift, 'text-anchor': anchor },
            svg('tspan', { x }, p.symbol.replace('.SIM', '')), svg('tspan', { class: 'petal-weight', x, dy: '1.15em' }, f.percent(result.holdings.find(h => h.symbol === p.symbol).weight)));
    });

    // Une poignée par frontière, sauf en haut : le départ du tracé reste fixe.
    const grips = !handles ? [] : shapes.slice(0, -1).map((p, i) => {
        const next = shapes[i + 1];
        const angle = (p.end + next.start) / 2;
        const [from, to] = [inner, Math.max(p.radius, next.radius, neutral) + 4];
        const at = r => [r * Math.cos(angle), r * Math.sin(angle)];
        const [[x1, y1], [x2, y2]] = [at(from), at(to)];
        const [a, b] = [result.holdings[i], result.holdings[i + 1]];
        return svg('g', { class: 'handle', role: 'slider', tabindex: 0, 'data-border': i, 'aria-label': handles.name(a.symbol, b.symbol), 'aria-valuemin': 0, 'aria-valuemax': Math.round((a.weight + b.weight) * 100),
            'aria-valuenow': Math.round(a.weight * 100), 'aria-valuetext': handles.value(a.symbol, f.percent(a.weight), b.symbol, f.percent(b.weight)) },
        svg('line', { class: 'handle-hit', x1, y1, x2, y2 }), svg('line', { class: 'handle-line', x1, y1, x2, y2 }), svg('circle', { class: 'handle-hit', cx: x2, cy: y2, r: 20 }), svg('circle', { class: 'handle-knob', cx: x2, cy: y2, r: 8 }));
    });

    return svg('svg', { viewBox: `${-half} ${-half} ${size} ${size}`, width: size, height: size, role: handles ? 'group' : 'img', 'aria-label': label },
        svg('circle', { class: 'core', r: inner - 3 }),
        ...links, ...petalNodes,
        svg('circle', { class: 'neutral-ring', r: neutral }),
        ...names, ...grips);
}

// Même tracé, sans données : attente ou portefeuille vide.
export function blankFingerprint(size) {
    const outer = size / 2 - 40;
    const rings = Array.from({ length: 9 }, (_, i) => svg('circle', { r: outer * (0.38 + i * 0.075), pathLength: 100 }));
    return svg('svg', { viewBox: `${-size / 2} ${-size / 2} ${size} ${size}`, width: size, height: size, class: 'blank', 'aria-hidden': 'true' }, ...rings);
}
