import { spark } from '../charts/spark.js';
import { el, svg } from './dom.js';

const Z95 = 1.96;
// Trois questions, chacune ouverte par son indicateur principal.
const GROUPS = { gain: ['cumulative', 'excess', 'annualized', 'sharpe'], risk: ['volatility', 'drawdown', 'beta'], build: ['effective', 'diversification'] };

function curves(key, { weeks, path, referencePath, series }) {
    const dated = values => values?.flatMap((value, i) => (value === null ? [] : [{ week: weeks[i], value }]));
    return {
        cumulative: () => spark(dated(path), { second: dated(referencePath) }),
        excess: () => spark(series.excess, { zero: 0 }),
        volatility: () => spark(series.volatility),
        sharpe: () => spark(series.sharpe, { zero: 0 }),
        drawdown: () => spark(dated(series.depth), { zero: 0, fill: true }),
        beta: () => spark(series.beta, { zero: 1 })
    }[key]?.() ?? null;
}

export function renderLedger(node, result, a, f, onExplain) {
    const why = metric => el('span', { class: 'why' }, a.reasons[metric.reason](metric));
    const show = (metric, print) => (metric.value === null ? why(metric) : print(metric));
    const print = {
        cumulative: m => f.change(m.value), annualized: m => f.change(m.value), excess: m => { const [number, unit] = f.points(m.value).split(' '); return el('span', {}, number, ' ', el('span', { class: 'unit' }, unit)); },
        volatility: m => f.percent(m.value), beta: m => f.ratio(m.value), diversification: m => f.ratio(m.value), effective: m => f.ratio(m.value),
        sharpe: m => el('span', {}, f.ratio(m.value), el('span', { class: 'sub' }, `± ${f.ratio(Z95 * m.standardError)}, ${a.marginNote}`)),
        drawdown: m => el('span', {}, f.change(m.value), m.trough ? el('span', { class: 'sub' }, a.drawdownDates(f.date(m.peak), f.date(m.trough), m.recovery && f.date(m.recovery))) : null)
    };
    const mine = {
        ...result.portfolio, ...result.relative, diversification: result.diversification,
        effective: { value: result.concentration.effectiveHoldings }
    };
    const entry = (key, first) => {
        const [name, meaning] = a.metrics[key];
        const other = result.reference?.[key];
        return el('div', { class: `entry e-${key}${first ? ' lead-entry' : ''}`, role: 'row' },
            el('div', { class: 'entry-name', role: 'rowheader' },
                el('span', { class: 'name' }, name,
                    el('button', { type: 'button', class: 'ask', 'aria-label': a.formulaOf(name), onclick: event => onExplain(event.currentTarget, key) },
                        svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, svg('circle', { cx: 10, cy: 10, r: 8.6 }), svg('path', { d: 'M10 9v5.200M10 5.700v.6' })))),
                el('span', { class: 'meaning' }, meaning)),
            el('div', { class: 'entry-curve', role: 'cell' }, curves(key, result)),
            el('div', { class: 'entry-value', role: 'cell' }, show(mine[key], print[key])),
            el('div', { class: 'entry-index', role: 'cell' }, other ? el('span', { class: 'index-label' }, result.benchmark) : null, other ? show(other, print[key]) : null));
    };
    node.setAttribute('role', 'table');
    node.replaceChildren(
        el('div', { class: 'entry entry-head', role: 'row' }, ...[a.columns[0], '', a.columns[1], result.benchmark].map(t => el('span', { role: 'columnheader' }, t))),
        ...Object.entries(GROUPS).flatMap(([name, keys]) => [
            el('div', { class: 'entry-group', role: 'row' }, el('h3', { role: 'columnheader' }, a.section[name])),
            ...keys.map((key, i) => entry(key, i === 0))]));
}

// Une seule infobulle pour toute la page, placée près du bouton sur grand écran, en bas sur mobile.
export function explain(tip, button, key, a) {
    const [name, meaning, ...details] = a.metrics[key];
    tip.replaceChildren(
        el('h3', {}, name), el('p', {}, meaning),
        el('dl', {}, ...details.map((text, i) => el('div', {}, el('dt', {}, a.parts[i]), el('dd', {}, text)))),
        el('button', { type: 'button', class: 'link', onclick: () => tip.hidePopover?.() ?? tip.classList.remove('open') }, a.tipClose));
    if (tip.showPopover) tip.showPopover();
    else tip.classList.add('open');
    const box = button.getBoundingClientRect();
    const own = tip.getBoundingClientRect();
    const below = box.bottom + 10 + own.height < innerHeight;
    tip.style.setProperty('--x', `${Math.max(12, Math.min(box.left - 24, innerWidth - own.width - 12))}px`);
    tip.style.setProperty('--y', `${Math.max(12, below ? box.bottom + 10 : box.top - own.height - 10)}px`);
}
