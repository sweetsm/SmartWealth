import { svg } from '../ui/dom.js';
import { linear, linePath } from './scale.js';

// Petite courbe sans axe. Les valeurs exactes sont dans la ligne du tableau.
export function spark(points, { zero = null, second = null, fill = false } = {}) {
    const W = 180;
    const H = 44;
    if (!points || points.length < 2) return null;
    const values = [...points, ...(second ?? [])].map(p => p.value);
    const low = Math.min(...values, zero ?? Infinity);
    const high = Math.max(...values, zero ?? -Infinity);
    const x = linear([Date.parse(points[0].week), Date.parse(points.at(-1).week)], [2, W - 6]);
    const y = linear([low, high], [H - 5, 5]);
    const line = list => linePath(list.map(p => [x(Date.parse(p.week)), y(p.value)]));
    const last = points.at(-1);
    return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spark', 'aria-hidden': 'true' },
        zero === null ? null : svg('line', { class: 'spark-zero', x1: 2, x2: W - 6, y1: y(zero), y2: y(zero) }),
        fill ? svg('path', { class: 'spark-fill', d: `${line(points)}L${x(Date.parse(last.week))},${y(0)}L2,${y(0)}Z` }) : null,
        second ? svg('path', { class: 'spark-second', d: line(second) }) : null,
        svg('path', { class: 'spark-line', d: line(points) }),
        svg('circle', { class: 'spark-end', cx: x(Date.parse(last.week)), cy: y(last.value), r: 3 }));
}
