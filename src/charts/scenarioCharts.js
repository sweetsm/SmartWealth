import { svg } from '../ui/dom.js';
import { linear, linePath, spreadLabels, ticks } from './scale.js';

const short = symbol => symbol.replace('.SIM', '');

// Trame : chaque titre passe de son poids initial (en haut) à son poids dans le scénario (en bas), fil par fil.
export function weave(initial, scenario, { width, label }) {
    const height = 118;
    const [top, bottom] = [20, 98];
    const nodes = [];
    let [a, b] = [0, 0];
    initial.forEach((h, i) => {
        const [wa, wb] = [h.weight * width, scenario[i].weight * width];
        const threads = Math.max(1, Math.round(Math.max(wa, wb) / 5));
        let path = '';
        for (let k = 0; k <= threads; k++) {
            const [x0, x1] = [a + 1.5 + Math.max(0, wa - 3) * k / threads, b + 1.5 + Math.max(0, wb - 3) * k / threads];
            path += `M${x0.toFixed(1)},${top}C${x0.toFixed(1)},${(top + bottom) / 2} ${x1.toFixed(1)},${(top + bottom) / 2} ${x1.toFixed(1)},${bottom}`;
        }
        const grown = scenario[i].weight - h.weight;
        nodes.push(svg('g', { class: `strand ${grown > 5e-4 ? 'more' : grown < -5e-4 ? 'less' : ''}`, 'data-symbol': h.symbol },
            svg('path', { class: 'hit', d: `M${a},${top - 14}H${a + wa}V${top}L${b + wb},${bottom}V${bottom + 14}H${b}V${bottom}L${a},${top}Z` }),
            svg('path', { class: 'threads', d: path }),
            wa > 2 ? svg('rect', { x: a + 1, y: top - 9, width: Math.max(1, wa - 2), height: 9 }) : null,
            wb > 2 ? svg('rect', { x: b + 1, y: bottom, width: Math.max(1, wb - 2), height: 9 }) : null));
        a += wa;
        b += wb;
    });
    return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label }, ...nodes);
}

// Évolution et recul des deux portefeuilles, avec un curseur commun aux deux panneaux.
export function pathsChart(node, { initial, scenario, changed }, { t, f, width, onRead }) {
    const narrow = width < 560;
    const [left, right, top] = [44, narrow ? 56 : 104, 16];
    const [main, gap, lower] = [narrow ? 220 : 290, 44, narrow ? 90 : 110];
    const height = top + main + gap + lower + 28;
    const { weeks } = initial;
    const time = linear([Date.parse(weeks[0]), Date.parse(weeks.at(-1))], [left, width - right]);
    const xs = weeks.map(w => time(Date.parse(w)));
    const all = [...initial.path, ...scenario.path].map(v => v * 100);
    const marks = ticks(Math.min(...all), Math.max(...all), 4);
    const y = linear([marks[0], marks.at(-1)], [top + main, top]);
    const depthTop = top + main + gap;
    const depthMarks = ticks(Math.min(-0.05, ...initial.series.depth, ...scenario.series.depth), 0, 2);
    const dy = linear([depthMarks[0], 0], [depthTop + lower, depthTop]);
    const line = (values, scale, factor = 1) => linePath(values.map((v, i) => [xs[i], scale(v * factor)]));
    const step = Math.max(1, Math.round(weeks.length / (narrow ? 60 : 130)));
    const rungs = changed ? xs.filter((_, i) => i % step === 0).map((x, k) => `M${x.toFixed(1)},${y(initial.path[k * step] * 100).toFixed(1)}V${y(scenario.path[k * step] * 100).toFixed(1)}`).join('') : '';
    const end = width - right;
    const labels = spreadLabels([
        { kind: 'before', name: t.initial, value: initial.path.at(-1), y: y(initial.path.at(-1) * 100) },
        ...(changed ? [{ kind: 'after', name: t.scenario, value: scenario.path.at(-1), y: y(scenario.path.at(-1) * 100) }] : [])
    ], narrow ? 20 : 38, top + 4, top + main - 16);
    const count = narrow ? 3 : 5;
    const dates = Array.from({ length: count }, (_, i) => Math.round(((i + 0.5) / count) * (weeks.length - 1)));
    const cursor = svg('g', { class: 'cursor', visibility: 'hidden' }, svg('line', { y1: top, y2: depthTop + lower }), ...['before', 'after'].map(k => svg('circle', { class: k, r: 5 })));

    const chart = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': t.pathsLabel },
        ...marks.map(m => svg('g', {}, svg('line', { class: m === 100 ? 'axis' : 'grid', x1: left, x2: end, y1: y(m), y2: y(m) }), svg('text', { class: 'tick', x: left - 8, y: y(m) + 4, 'text-anchor': 'end' }, f.whole(m)))),
        ...depthMarks.map(m => svg('g', {}, svg('line', { class: 'grid', x1: left, x2: end, y1: dy(m), y2: dy(m) }), svg('text', { class: 'tick', x: left - 8, y: dy(m) + 4, 'text-anchor': 'end' }, f.wholePercent(m)))),
        ...dates.map(i => svg('text', { class: 'tick', x: xs[i], y: height - 6, 'text-anchor': 'middle' }, f.month(weeks[i]))),
        svg('path', { class: 'rungs', d: rungs }),
        svg('path', { class: 'line before', d: line(initial.path, y, 100) }), svg('path', { class: 'line before thin', d: line(initial.series.depth, dy) }),
        ...(changed ? [svg('path', { class: 'line after', d: line(scenario.path, y, 100) }), svg('path', { class: 'line after thin', d: line(scenario.series.depth, dy) })] : []),
        svg('text', { class: 'panel-title', x: left, y: depthTop - 12 }, t.depthTitle),
        ...labels.map(l => svg('g', { class: `end ${l.kind}` }, svg('line', { x1: end + 5, x2: end + 15, y1: l.y, y2: l.y }), svg('text', { class: 'end-value', x: end + 20, y: l.y + 4 }, f.whole(l.value * 100)),
            narrow ? null : svg('text', { class: 'end-name', x: end + 20, y: l.y + 20 }, l.name))),
        cursor);

    let index = null;
    const read = (i, spoken = false) => {
        index = i;
        cursor.setAttribute('visibility', i === null ? 'hidden' : 'visible');
        const k = i ?? weeks.length - 1;
        cursor.querySelector('line').setAttribute('x1', xs[k]);
        cursor.querySelector('line').setAttribute('x2', xs[k]);
        for (const [name, path] of [['before', initial.path], ['after', scenario.path]]) {
            const dot = cursor.querySelector(`.${name}`);
            dot.setAttribute('cx', xs[k]);
            dot.setAttribute('cy', y(path[k] * 100));
        }
        onRead({ week: weeks[k], before: initial.path[k] - 1, after: scenario.path[k] - 1, depthBefore: initial.series.depth[k], depthAfter: scenario.series.depth[k], spoken });
    };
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
        if (!(e.key in moves)) return;
        e.preventDefault();
        read(Math.min(weeks.length - 1, Math.max(0, moves[e.key])), true);
    };
    node.replaceChildren(chart);
    read(null);
}

// Le graphique est la commande : le trait vertical est le choc. Les droites ont pour pente les bêtas.
export function shockChart({ limits, value, project, changed }, { t, f, width }) {
    const narrow = width < 520;
    const [left, right, top, bottom] = [50, narrow ? 12 : 24, 18, 46];
    const height = narrow ? 300 : 360;
    const steps = Array.from({ length: 33 }, (_, i) => limits.min + ((limits.max - limits.min) * i) / 32);
    const lines = (changed ? ['before', 'after'] : ['before']).map(kind => ({ kind, points: steps.map(m => ({ m, ...project(kind, m) })) }));
    const all = lines.flatMap(l => l.points.flatMap(p => [p.value - p.margin, p.value + p.margin]));
    const marks = ticks(Math.min(...all, 0), Math.max(...all, 0), 6);
    const x = linear([limits.min, limits.max], [left, width - right]);
    const y = linear([marks[0], marks.at(-1)], [height - bottom, top]);
    const area = points => `${linePath(points.map(p => [x(p.m), y(p.value + p.margin)]))}${linePath([...points].reverse().map(p => [x(p.m), y(p.value - p.margin)])).replace('M', 'L')}Z`;
    const now = Object.fromEntries(lines.map(l => [l.kind, project(l.kind, value)]));
    const labels = spreadLabels(lines.map(l => ({ kind: l.kind, y: y(now[l.kind].value) })), 22, top + 8, height - bottom - 6);
    const flip = x(value) > width - right - 150;

    const chart = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}` },
        svg('g', { 'aria-hidden': 'true' },
            ...marks.map(m => svg('g', {}, svg('line', { class: m === 0 ? 'axis' : 'grid', x1: left, x2: width - right, y1: y(m), y2: y(m) }), svg('text', { class: 'tick', x: left - 8, y: y(m) + 4, 'text-anchor': 'end' }, f.wholePercent(m)))),
            ...[-0.5, -0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].filter((_, i) => !narrow || i % 2 === 1).map(m => svg('text', { class: 'tick', x: x(m), y: height - bottom + 20, 'text-anchor': 'middle' }, m > 0 ? f.change(m).replace(/[,.]0/, '') : f.wholePercent(m))),
            svg('text', { class: 'axis-name', x: width - right, y: height - 5, 'text-anchor': 'end' }, t.shockAxis),
            ...lines.map(l => svg('path', { class: `fan ${l.kind}`, d: area(l.points) })),
            ...lines.map(l => svg('path', { class: `line ${l.kind} projected`, d: linePath(l.points.map(p => [x(p.m), y(p.value)])) }))),
        svg('g', { class: 'grip', role: 'slider', tabindex: 0, 'aria-label': t.shockLabel, 'aria-valuemin': limits.min * 100, 'aria-valuemax': limits.max * 100, 'aria-valuenow': Math.round(value * 100), 'aria-valuetext': t.shockValue(f.change(value), f.change(now.before.value), f.change((now.after ?? now.before).value)) },
            svg('line', { class: 'grip-hit', x1: x(value), x2: x(value), y1: top, y2: height - bottom }),
            svg('line', { class: 'grip-line', x1: x(value), x2: x(value), y1: top, y2: height - bottom }),
            svg('path', { class: 'grip-knob', d: `M${x(value)},${height - bottom}l-9,-11v-13h18v13z` }),
            ...lines.map(l => svg('circle', { class: `grip-dot ${l.kind}`, cx: x(value), cy: y(now[l.kind].value), r: 6 })),
            ...labels.map(l => svg('text', { class: `grip-value ${l.kind}`, x: x(value) + (flip ? -14 : 14), y: l.y + 5, 'text-anchor': flip ? 'end' : 'start' }, `${l.kind === 'before' ? t.initial : t.scenario} ${f.change(now[l.kind].value)}`))));
    return { chart, toValue: clientX => x.invert(clientX - chart.getBoundingClientRect().left) };
}

// Effet du choc titre par titre : trait pour l'initial, bande gravée pour le scénario.
export function effectsChart(before, after, { width, t, f, changed }) {
    const [row, top] = [46, 8];
    const height = top + before.length * row + 26;
    const all = [...before, ...after].map(e => e.effect);
    const marks = ticks(Math.min(0, ...all), Math.max(0, ...all), width < 420 ? 2 : 4);
    const x = linear([marks[0], marks.at(-1)], [2, width - 2]);
    return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${t.effectsLabel}. ${before.map((e, i) => `${e.symbol} ${f.change(e.effect)}, ${f.change(after[i].effect)}`).join('. ')}` },
        ...marks.map((m, i) => svg('g', {}, svg('line', { class: m === 0 ? 'axis' : 'grid', x1: x(m), x2: x(m), y1: top, y2: height - 24 }), svg('text', { class: 'tick', x: x(m), y: height - 6, 'text-anchor': i === 0 ? 'start' : i === marks.length - 1 ? 'end' : 'middle' }, f.wholePercent(m)))),
        ...before.map((e, i) => {
            const y0 = top + i * row;
            const [a, b] = [x(0), x(after[i].effect)].sort((p, q) => p - q);
            let threads = '';
            for (let k = 0; k < 4; k++) threads += `M${a},${y0 + 25 + k * 4}H${b}`;
            return svg('g', { class: `effect${changed ? '' : ' alone'}`, 'data-symbol': e.symbol },
                svg('rect', { class: 'hit', x: 0, y: y0, width, height: row }),
                svg('text', { class: 'row-name', x: 2, y: y0 + 15 }, short(e.symbol)),
                svg('text', { class: 'row-value', x: width - 2, y: y0 + 15, 'text-anchor': 'end' }, changed ? t.fromTo(f.change(e.effect), f.change(after[i].effect)) : f.change(e.effect)),
                svg('path', { class: 'threads', d: threads }),
                changed ? svg('line', { class: 'weight-mark', x1: x(e.effect), x2: x(e.effect), y1: y0 + 21, y2: y0 + 41 }) : null);
        }));
}

// Pires intervalles rejoués : trois mesures sur le même axe.
export function replayChart(replay, scale, { width, f, t, changed }) {
    const x = linear(scale, [2, width - 2]);
    const rows = [['index', t.index, replay.index], ['before', t.initial, replay.initial], ...(changed ? [['after', t.scenario, replay.scenario]] : [])].filter(r => r[2] !== null);
    const height = rows.length * 34;
    return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': rows.map(r => `${r[1]} ${f.change(r[2])}`).join(', ') },
        svg('line', { class: 'axis', x1: x(0), x2: x(0), y1: 0, y2: height }),
        ...rows.map(([kind, name, value], i) => {
            const [a, b] = [x(0), x(value)].sort((p, q) => p - q);
            return svg('g', { class: `replay ${kind}` },
                svg('text', { x: 2, y: i * 34 + 14 }, name), svg('text', { class: 'row-value', x: width - 2, y: i * 34 + 14, 'text-anchor': 'end' }, f.change(value)),
                svg('rect', { x: a, y: i * 34 + 20, width: Math.max(1, b - a), height: 7 }));
        }));
}
