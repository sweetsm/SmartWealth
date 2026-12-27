import { contributions, effectiveRing, riskReturn } from '../charts/riskCharts.js';
import { el } from './dom.js';

export function renderRisk({ contrib, scatter, scatterNote }, result, a, f) {
    contrib.replaceChildren(contributions(result, { width: contrib.clientWidth, t: a, f }));
    const ready = result.holdings.every(h => h.annualized.value !== null && h.volatility.value !== null);
    scatterNote.textContent = !ready ? a.scatterShort : result.riskFree === null ? a.scatterNoRate : a.scatterNote;
    scatter.replaceChildren(...(ready ? [riskReturn(result, { width: scatter.clientWidth, t: a, f })] : []));
}

export function renderDiversification({ ring, matrix, note, pair }, result, a, f) {
    const count = result.holdings.length;
    const effective = f.one(result.concentration.effectiveHoldings);
    ring.replaceChildren(
        el('div', { class: 'ring-wrap' }, effectiveRing(count, result.concentration.effectiveHoldings, a.ringLabel(count, effective)), el('span', { class: 'ring-value', 'aria-hidden': 'true' }, effective)),
        el('p', { class: 'ring-text' }, a.ringText(count)),
        result.diversification.value === null ? el('p', {}, a.reasons[result.diversification.reason](result.diversification)) : el('p', {}, a.ringRatio(f.ratio(result.diversification.value))));

    note.textContent = result.correlation && count > 1 ? a.correlationIntro : count > 1 ? a.correlationShort : a.reasons.SINGLE_ASSET();
    pair.textContent = result.correlation && count > 1 ? a.pairHint : '';
    matrix.closest('.matrix-box').classList.toggle('empty', !result.correlation || count < 2);
    if (!result.correlation || count < 2) { matrix.replaceChildren(); return; }

    const names = result.holdings.map(h => h.symbol);
    const read = (i, j) => { pair.textContent = a.pair(names[j], names[i], f.ratio(result.correlation[i][j]), result.correlation[i][j]); };
    const cell = (value, i, j) => el('td', { 'data-symbol': names[i], 'data-other': names[j] }, value === null ? '·' : el('button', {
        type: 'button', class: `cell ${value < 0 ? 'negative' : 'positive'}${Math.abs(value) > 0.55 ? ' strong' : ''}`,
        '--v': Math.abs(value).toFixed(3), 'aria-label': `${names[j]}, ${names[i]}${a.colon}${f.ratio(value)}`,
        onclick: () => read(i, j), onpointerenter: () => read(i, j), onfocus: () => read(i, j)
    }, f.ratio(value)));
    // Triangle inférieur seulement : l'autre moitié répéterait les mêmes nombres.
    matrix.replaceChildren(
        el('tbody', {}, ...result.correlation.slice(1).map((row, k) => el('tr', {}, el('th', { scope: 'row' }, names[k + 1]), ...row.slice(0, k + 1).map((value, j) => cell(value, k + 1, j))))),
        el('tfoot', {}, el('tr', {}, el('td', {}), ...names.slice(0, -1).map(n => el('th', { scope: 'col' }, n.replace('.SIM', ''))))));
}
