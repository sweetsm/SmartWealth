import { PERIODS } from '../config.js';
import { el } from './dom.js';

export function renderPeriods(node, selected, availableWeeks, a, onSelect) {
    node.replaceChildren(...[...PERIODS, null].map(weeks => {
        const tooLong = weeks !== null && availableWeeks !== undefined && weeks > availableWeeks;
        return el('button', {
            type: 'button', 'aria-pressed': String(weeks === selected), disabled: tooLong && weeks !== selected ? '' : null,
            title: tooLong ? a.unavailablePeriod(availableWeeks) : null, onclick: () => onSelect(weeks)
        }, a.periods[weeks ?? 'all']);
    }));
}

export function renderReadout(node, spoken, reading, benchmark, a, f) {
    const items = [
        ['week', a.readWeek, f.date(reading.week)],
        ['portfolio', a.portfolioShort, f.change(reading.portfolio)],
        reading.reference === undefined ? null : ['reference', benchmark, reading.reference === null ? a.readMissing : f.change(reading.reference)],
        reading.held ? ['held', reading.held.symbol, f.change(reading.held.value)] : null,
        ['depth', a.readDepth, f.change(reading.depth)]
    ].filter(Boolean);
    node.replaceChildren(...items.map(([kind, name, value]) => el('div', { class: `read ${kind}` }, el('dt', {}, name), el('dd', {}, value))));
    if (reading.spoken) spoken.textContent = items.map(([, name, value]) => `${name} ${value}`).join(', ');
}

export function renderPerformanceNotes(node, result, expectedWeek, a, f) {
    const notes = [];
    if (result.startShift) notes.push(a.startShift(result.startShift, f.date(result.first)));
    if (result.last < expectedWeek) notes.push(a.endsEarly(f.date(result.last)));
    if (result.gaps) notes.push(a.gaps(result.gaps));
    if (result.referenceGaps) notes.push(a.referenceGaps(result.referenceGaps));
    if (result.volatilityWithoutFlagged?.value != null && result.portfolio.volatility.value !== null) {
        const list = result.flagged.map(x => `${x.symbol}, ${f.date(x.week)}, ${f.change(x.value)}`).join(a.semicolon);
        notes.push(a.flagged(list, f.percent(result.portfolio.volatility.value), f.percent(result.volatilityWithoutFlagged.value)));
    }
    node.replaceChildren(
        el('p', { class: 'assumptions' }, a.assumptions(result.base, f.date(result.first), f.date(result.last), result.observations)),
        ...notes.map(text => el('p', { class: 'note' }, text)));
}

// Une ligne par trimestre environ, plus la dernière semaine.
export function renderPerformanceTable(table, result, a, f) {
    const { weeks, path, referencePath, series } = result;
    const step = Math.max(1, Math.round(weeks.length / 14));
    const rows = weeks.map((_, i) => i).filter(i => i % step === 0 && i < weeks.length - step / 2);
    rows.push(weeks.length - 1);
    table.replaceChildren(
        el('thead', {}, el('tr', {}, ...a.tableColumns(result.benchmark).map(name => el('th', { scope: 'col' }, name)))),
        el('tbody', {}, ...rows.map(i => el('tr', {}, el('th', { scope: 'row' }, f.date(weeks[i])), el('td', {}, f.change(path[i] - 1)),
            el('td', {}, referencePath?.[i] ? f.change(referencePath[i] - 1) : a.readMissing), el('td', {}, f.change(series.depth[i]))))));
}
