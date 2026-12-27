import { fingerprint } from '../charts/fingerprint.js';
import { fullScale } from '../charts/fingerprintGeometry.js';
import { performanceChart } from '../charts/performance.js';
import { stress } from '../scenario/stress.js';
import { el, svg } from '../ui/dom.js';
import { tell } from '../ui/decisionText.js';
import { isShare, metricPrinter, verdictOf } from '../ui/scenarioView.js';

// Largeur utile d'une page Lettre ou A4 avec les marges définies dans report.css.
const WIDTH = 660;
const LEDGER = ['cumulative', 'annualized', 'volatility', 'sharpe', 'drawdown'];

const table = (head, rows, name) => el('table', { class: name }, el('thead', {}, el('tr', {}, ...head.map(h => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, ...rows.map(row => el('tr', {}, ...row.map((c, i) => el(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c))))));

export function buildReport({ result, rules, reports, comparison, shock, excluded, mode, today, language }, { a, d, t, f }) {
    const r = a.report;
    const print = metricPrinter(f);
    const why = m => a.reasons[m.reason](m);
    const show = (m, key) => (!m ? '' : m.value === null ? why(m) : key === 'sharpe' ? `${f.ratio(m.value)} ± ${f.ratio(1.96 * m.standardError)}` : print[key](m.value));
    const part = (title, ...content) => el('section', { class: 'report-part' }, el('h2', {}, title), ...content);

    const cover = el('header', { class: 'report-cover' },
        el('div', { class: 'report-brand' }, svg('svg', { viewBox: '0 0 64 64', class: 'monogram', 'aria-hidden': 'true' }, svg('use', { href: '#monogram' })), el('span', { class: 'wordmark' }, 'SmartWealth')),
        el('p', { class: `report-nature ${mode}` }, r.nature[mode]),
        el('h1', {}, r.title),
        el('dl', { class: 'report-facts' }, ...[
            [r.period, `${f.date(result.first)} – ${f.date(result.last)}`], [r.source, r.sources[mode]], [r.base, result.base], [r.rate, result.riskFree === null ? r.noRate : f.rate(result.riskFree)],
            [r.observations, r.weekly(result.observations)], [r.made, f.date(today)], ...(excluded.length ? [[r.excluded, excluded.join(', ')]] : [])
        ].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))));

    const list = result.holdings.map(h => a.printItem(h.symbol, f.percent(h.weight), h.riskShare.value === null ? '' : f.percent(h.riskShare.value))).join('. ');
    const overview = el('div', { class: 'report-overview' },
        el('div', {}, el('p', { class: 'report-lead' }, a.replayed[result.requested ?? 'all'] ?? a.replayed.all), el('p', { class: 'report-figure' }, f.change(result.portfolio.cumulative.value)),
            el('p', {}, result.reference ? a.heroIndex(result.benchmark, f.change(result.reference.cumulative.value)) : a.heroNoIndex), el('p', { class: 'sub' }, a.heroCaveat)),
        fingerprint(result, 290, a.printLabel(list), f));

    const chart = el('div', { class: 'chart' });
    performanceChart(chart, result, { t: a, f, focus: null, width: WIDTH, tall: 230, onRead: () => {} });

    const structure = [
        [a.metrics.excess[0], result.relative.excess.value === null ? why(result.relative.excess) : f.points(result.relative.excess.value), ''],
        [a.metrics.beta[0], show(result.relative.beta, 'beta'), ''],
        [a.metrics.effective[0], f.ratio(result.concentration.effectiveHoldings), ''],
        [a.metrics.diversification[0], show(result.diversification, 'diversification'), '']
    ];

    const findings = rules.filter(x => x.fired).map(x => {
        const text = tell(x, d, f, { benchmark: result.benchmark });
        return el('article', { class: 'report-finding' },
            el('p', { class: 'finding-figure' }, text.figure, text.unit ? el('span', {}, text.unit) : null),
            el('div', {}, el('h3', {}, text.claim), el('p', { class: 'report-evidence' }, text.figures.map(([k, v]) => `${k}${a.colon}${v}`).join(a.semicolon)), el('p', {}, text.meaning), el('p', { class: 'sub' }, `${d.parts.limit}${a.colon}${text.limit}`),
                el('p', { class: 'sub' }, `${d.parts.rule}${a.colon}${text.rule ?? d.always}`)));
    });

    return el('article', { class: `report ${mode}-${language}` },
        cover, overview,
        part(r.indicators, table([a.columns[0], a.columns[1], result.benchmark], [...LEDGER.map(k => [a.metrics[k][0], show(result.portfolio[k], k), show(result.reference?.[k], k)]), ...structure], 'report-table')),
        part(r.performance, chart),
        part(r.holdings, table(r.holdingHead, result.holdings.map(h => [h.symbol, f.percent(h.weight), show(h.riskShare, 'largest'), show(h.volatility, 'volatility'), show(h.annualized, 'annualized')]), 'report-table short')),
        part(d.title, el('p', { class: 'sub' }, d.note), ...findings),
        scenarioPart({ comparison, shock, a, f, print, show, part, r }),
        part(r.quality, table([t.columns[0], t.columns[3], t.columns[4], t.columns[5]], reports.map(x => [x.symbol, t.weeksOf(x.weeks, x.expected), f.date(x.last), t.statuses[x.status]]), 'report-table')),
        part(r.method, el('ul', { class: 'report-list' }, ...r.methods.map(m => el('li', {}, m)))));
}

function scenarioPart({ comparison, shock, a, f, print, show, part, r }) {
    if (comparison?.status !== 'ok') return null;
    const { initial, scenario, changed, rows, gap } = comparison;
    const l = a.lab;
    const verdict = verdictOf(comparison);
    const scale = fullScale(initial.holdings, scenario.holdings);
    const prints = [[l.initial, initial], [l.scenario, scenario]].map(([name, x]) => el('figure', {}, fingerprint(x, 256, l.printLabel(name, ''), f, { scale }), el('figcaption', {}, name)));
    const [before, after] = [stress(initial, shock), stress(scenario, shock)];
    const own = shock.symbol && shock.own ? r.shockOwn(shock.symbol, f.change(shock.own)) : '';
    const fx = shock.currency ? r.shockFx(f.change(shock.currency)) : '';
    const blow = x => (x.value === null ? a.reasons[x.reason](x) : `${f.change(x.value)} ± ${f.percent(x.margin)}`);
    return part(r.scenario,
        ...(changed ? [
            el('p', { class: 'kind history' }, l.historyTag),
            el('div', { class: 'report-prints' }, ...prints),
            table(l.rowHead, [
                ...initial.holdings.map((h, i) => [h.symbol, f.percent(h.weight), f.percent(scenario.holdings[i].weight), f.points(scenario.holdings[i].weight - h.weight)]),
                ...rows.map(x => [x.key === 'largest' ? l.largest : a.metrics[x.key][0], show(x.from, x.key), show(x.to, x.key), x.change === null ? '' : isShare(x.key) ? f.points(x.change) : f.signed(x.change)])
            ], 'report-table'),
            el('p', {}, verdict === 'none' ? l.verdict.none : l.verdict[verdict](f.signed(gap.value), f.ratio(1.96 * gap.standardError)))
        ] : [el('p', {}, r.noScenario)]),
        el('div', { class: 'report-projection' }, el('p', { class: 'kind projection' }, l.projectionTag), el('p', {}, r.shock(f.change(shock.market), own, fx)),
            table(['', l.initial, ...(changed ? [l.scenario] : [])], [[l.shockEffect, blow(before), ...(changed ? [blow(after)] : [])]], 'report-table'),
            el('p', { class: 'sub' }, `${l.projectionNote} ${l.marginNote}`)));
}
