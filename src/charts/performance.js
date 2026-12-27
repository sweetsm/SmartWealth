import { svg } from '../ui/dom.js';
import { linear, linePath, spreadLabels, ticks } from './scale.js';

let drawn = 0;
const ZONES = [0, -0.05, -0.1, -0.2, -1];

// Deux panneaux sur le même axe de temps : évolution (base 100) et recul depuis le plus haut.
export function performanceChart(node, result, { t, f, focus, width, tall, onRead }) {
    const chartId = ++drawn;
    const narrow = width < 560;
    const right = narrow ? 58 : 112;
    const left = narrow ? 42 : 46;
    const top = 26;
    const main = tall ?? (narrow ? 260 : Math.min(420, Math.max(300, width * 0.36)));
    const gap = 50;
    const lower = narrow ? 110 : 150;
    const height = top + main + gap + lower + 30;
    const { weeks, path, referencePath, series } = result;
    const held = focus ? result.holdings.find(h => h.symbol === focus) : null;

    // Les abscisses suivent les dates réelles : une semaine manquante laisse un espace.
    const start = Date.parse(weeks[0]);
    const time = linear([start, Date.parse(weeks.at(-1))], [left, width - right]);
    const xs = weeks.map(w => time(Date.parse(w)));

    const everything = [...path, ...(referencePath ?? []), ...(held?.path ?? [])].filter(v => v !== null).map(v => v * 100);
    const marks = ticks(Math.min(...everything), Math.max(...everything), narrow ? 4 : 5);
    const y = linear([marks[0], marks.at(-1)], [top + main, top]);
    const floor = Math.min(...series.depth, ...(series.referenceDepth ?? []).filter(v => v !== null), -0.05);
    const depthMarks = ticks(floor, 0, 3);
    const depthTop = top + main + gap;
    const dy = linear([depthMarks[0], 0], [depthTop + lower, depthTop]);

    const points = (values, scale) => values.map((v, i) => (v === null ? null : [xs[i], scale(v)]));
    const at = week => xs[weeks.indexOf(week)];
    const right0 = width - right;

    const grid = [
        ...marks.map(m => svg('g', {}, svg('line', { class: m === 100 ? 'axis base' : 'grid', x1: left, x2: right0, y1: y(m), y2: y(m) }), svg('text', { class: 'tick', x: left - 8, y: y(m) + 4, 'text-anchor': 'end' }, f.whole(m)))),
        ...depthMarks.map(m => svg('g', {}, svg('line', { class: 'grid', x1: left, x2: right0, y1: dy(m), y2: dy(m) }), svg('text', { class: 'tick', x: left - 8, y: dy(m) + 4, 'text-anchor': 'end' }, f.wholePercent(m)))),
        ...dateTicks(weeks, narrow ? 3 : 6).map(w => svg('text', { class: 'tick', x: at(w), y: height - 6, 'text-anchor': 'middle' }, f.month(w)))
    ];

    // Période de la perte maximale, du sommet au retour à ce niveau.
    const { peak, trough, recovery } = result.portfolio.drawdown;
    const band = peak ? svg('rect', { class: 'fall-band', x: at(peak), width: (recovery ? at(recovery) : right0) - at(peak), y: top, height: main + gap + lower }) : null;

    const area = `${linePath(points(series.depth, dy))}L${xs.at(-1)},${dy(0)}L${xs[0]},${dy(0)}Z`;
    const zones = ZONES.slice(1).map((end, i) => {
        const y1 = dy(Math.max(ZONES[i], depthMarks[0]));
        const y2 = dy(Math.max(end, depthMarks[0]));
        const id = `zone${chartId}-${i}`;
        return y2 > y1 ? svg('g', {}, svg('clipPath', { id }, svg('rect', { x: left, width: right0 - left, y: y1, height: y2 - y1 })), svg('path', { class: `zone z${i}`, d: area, 'clip-path': `url(#${id})` })) : null;
    });

    const events = [];
    if (trough) {
        const flip = at(trough) > right0 - 130;
        events.push(svg('g', { class: 'event' }, svg('circle', { cx: at(trough), cy: dy(result.portfolio.drawdown.value), r: 5 }),
            svg('text', { x: at(trough) + (flip ? -10 : 10), y: dy(result.portfolio.drawdown.value) + 5, 'text-anchor': flip ? 'end' : 'start' }, t.eventTrough(f.change(result.portfolio.drawdown.value)))));
    }
    const flagged = result.flagged.filter(o => weeks.includes(o.week));
    flagged.slice(0, 3).forEach(o => {
        const px = at(o.week);
        const py = y(path[weeks.indexOf(o.week)] * 100);
        const flip = px > right0 - 130;
        events.push(svg('g', { class: 'event odd' }, svg('line', { x1: px, x2: px, y1: py - 8, y2: top + 6 }), svg('circle', { cx: px, cy: py, r: 5 }),
            svg('text', { x: px + (flip ? -8 : 8), y: top + 12, 'text-anchor': flip ? 'end' : 'start' }, `${o.symbol} ${f.change(o.value)}`)));
    });
    const rebalances = result.rebalances.map(w => svg('line', { class: 'rebalance', x1: at(w), x2: at(w), y1: top + main, y2: top + main + 7 }));

    const labels = spreadLabels([
        { name: t.portfolioShort, value: path.at(-1), kind: 'portfolio', y: y(path.at(-1) * 100) },
        referencePath ? { name: result.benchmark, value: referencePath.at(-1), kind: 'reference', y: y(referencePath.at(-1) * 100) } : null,
        held ? { name: held.symbol, value: held.path.at(-1), kind: 'held', y: y(held.path.at(-1) * 100) } : null
    ].filter(Boolean), narrow ? 20 : 38, top + 4, top + main - (narrow ? 0 : 16)).map(l => svg('g', { class: `end ${l.kind}` },
        svg('line', { x1: right0 + 5, x2: right0 + 15, y1: l.y, y2: l.y }),
        svg('text', { x: right0 + 20, y: l.y + 4, class: 'end-value' }, f.whole(l.value * 100)),
        narrow ? null : svg('text', { x: right0 + 20, y: l.y + 20, class: 'end-name' }, l.name)));

    const cursor = svg('g', { class: 'cursor', visibility: 'hidden' },
        svg('line', { y1: top, y2: depthTop + lower }),
        ...['portfolio', 'reference', 'held', 'depth'].map(k => svg('circle', { class: k, r: 5, visibility: 'hidden' })));

    const chart = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': t.performanceLabel },
        band, ...grid, ...zones,
        svg('path', { class: 'line depth-line', d: linePath(points(series.depth, dy)) }),
        series.referenceDepth ? svg('path', { class: 'line reference thin', d: linePath(points(series.referenceDepth, dy)) }) : null,
        svg('text', { class: 'panel-title', x: left, y: depthTop - 14 }, t.depthTitle),
        ...rebalances,
        referencePath ? svg('path', { class: 'line reference', d: linePath(points(referencePath.map(v => v && v * 100), y)) }) : null,
        held ? svg('path', { class: 'line held', d: linePath(points(held.path.map(v => v * 100), y)) }) : null,
        svg('path', { class: 'line portfolio', d: linePath(points(path.map(v => v * 100), y)) }),
        ...events, ...labels, cursor);

    let index = null;
    function read(i, spoken = false) {
        index = i;
        cursor.setAttribute('visibility', i === null ? 'hidden' : 'visible');
        const k = i ?? weeks.length - 1;
        if (i !== null) {
            const line = cursor.querySelector('line');
            line.setAttribute('x1', xs[k]);
            line.setAttribute('x2', xs[k]);
            const dots = { portfolio: y(path[k] * 100), reference: referencePath?.[k] ? y(referencePath[k] * 100) : null, held: held ? y(held.path[k] * 100) : null, depth: dy(series.depth[k]) };
            for (const [name, cy] of Object.entries(dots)) {
                const dot = cursor.querySelector(`.${name}`);
                dot.setAttribute('visibility', cy === null ? 'hidden' : 'inherit');
                if (cy !== null) { dot.setAttribute('cx', xs[k]); dot.setAttribute('cy', cy); }
            }
        }
        onRead({
            week: weeks[k], portfolio: path[k] - 1, reference: referencePath ? (referencePath[k] === null ? null : referencePath[k] - 1) : undefined,
            held: held ? { symbol: held.symbol, value: held.path[k] - 1 } : null, depth: series.depth[k], spoken, atEnd: i === null
        });
    }

    const nearest = clientX => {
        const px = clientX - chart.getBoundingClientRect().left;
        return xs.reduce((best, v, i) => (Math.abs(v - px) < Math.abs(xs[best] - px) ? i : best), 0);
    };
    node.onpointermove = e => read(nearest(e.clientX));
    node.onpointerdown = e => read(nearest(e.clientX));
    node.onpointerleave = e => { if (e.pointerType === 'mouse') read(null); };
    node.onkeydown = e => {
        const now = index ?? weeks.length - 1;
        const moves = { ArrowLeft: now - 1, ArrowRight: now + 1, PageUp: now - 13, PageDown: now + 13, Home: 0, End: weeks.length - 1 };
        if (e.key === 'Escape') read(null);
        if (!(e.key in moves)) return;
        e.preventDefault();
        read(Math.min(weeks.length - 1, Math.max(0, moves[e.key])), true);
    };
    node.replaceChildren(chart);
    read(null);
}

function dateTicks(weeks, count) {
    const step = Math.max(1, Math.round((weeks.length - 1) / count));
    const picked = [];
    for (let i = Math.round(step / 2); i < weeks.length; i += step) picked.push(weeks[i]);
    return picked;
}
