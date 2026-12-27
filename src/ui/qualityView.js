import { weeksBetween } from '../data/calendar.js';
import { el, svg } from './dom.js';

const WIDTH = 300;
const HEIGHT = 22;

function coverageStrip(report, axis, t) {
    const total = weeksBetween(axis.first, axis.last) + 1;
    const x = week => (weeksBetween(axis.first, week) / total) * WIDTH;
    const step = WIDTH / total;
    const center = week => x(week) + step / 2;

    const marks = [
        svg('rect', { class: 'covered', x: x(report.first), y: 7, width: x(report.last) + step - x(report.first), height: 8 }),
        ...report.missing.map(w => svg('rect', { class: 'gap', x: center(w) - 1.5, y: 3, width: 3, height: 16 })),
        ...report.corporateActions.map(a => svg('path', { class: 'action', d: `M${center(a.week)} 5l6 6-6 6-6-6z` })),
        ...report.outliers.map(o => svg('circle', { class: 'outlier', cx: center(o.week), cy: 11, r: 4.5 }))
    ];
    return svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: 'strip', role: 'img', 'aria-label': t.coverageLabel(report) }, ...marks);
}

export function renderQuality(node, series, reports, t, format) {
    const axis = {
        first: reports.map(r => r.first).sort()[0],
        last: reports.map(r => r.last).sort().at(-1)
    };
    const years = [];
    for (let year = Number(axis.first.slice(0, 4)) + 1; year <= Number(axis.last.slice(0, 4)); year++) years.push(year);
    const total = weeksBetween(axis.first, axis.last) + 1;
    const ruler = el('div', { class: 'series series-ruler', 'aria-hidden': 'true' }, el('span', {}), el('div', { class: 'ruler' },
        ...years.map(year => el('span', { '--at': (((Date.parse(`${year}-01-01`) - Date.parse(axis.first)) / 6048e5) / total).toFixed(4) }, String(year)))), el('span', {}));
    node.replaceChildren(ruler, ...series.map((item, i) => {
        const report = reports[i];
        const findings = [
            ...report.issues.map(code => t.issues[code](report, format.date, format.change)),
            ...report.corporateActions.map(a => t.action(a, format.date)),
            ...(report.expired ? [t.expired] : [])
        ];
        return el('article', { class: 'series', 'data-symbol': item.kind === 'asset' ? item.symbol : null },
            el('h3', {}, item.symbol, el('span', { class: 'sub' }, [t.kinds[item.kind] || (item.name === item.symbol ? '' : item.name), item.kind === 'fx' ? '' : item.currency].filter(Boolean).join(', '))),
            el('div', { class: 'series-strip' }, coverageStrip(report, axis, t), el('span', { class: 'sub' }, `${t.weeksOf(report.weeks, report.expected)}, ${t.until(format.date(report.last))}`)),
            el('div', { class: 'series-state' }, el('strong', { class: `status ${report.status}` }, t.statuses[report.status]),
                ...(findings.length ? findings : [t.noIssue]).map(text => el('p', {}, text))));
    }));
}
