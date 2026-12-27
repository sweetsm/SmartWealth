import { blankFingerprint, fingerprint } from '../charts/fingerprint.js';
import { el, svg } from './dom.js';

const KEYS = {
    angle: 'M10 20L3 5A17 17 0 0 1 17 5Z', area: 'M10 20L3 5A17 17 0 0 1 17 5Z', ring: 'M10 2A8 8 0 1 1 9.99 2', wave: 'M1 11Q3.2 5 5.5 11T10 11T14.500 11T19 11', thread: 'M2 3Q10 10 18 3M2 7Q10 11 18 7M2 11Q10 12 18 11'
};

export function renderHero({ headline, note, print, key }, { result, statement, period, width, loading, a, f }) {
    if (result?.status === 'ok') {
        headline.replaceChildren(el('span', { class: 'lead' }, a.replayed[period ?? 'all']), ' ', el('span', { class: 'figure' }, f.change(result.portfolio.cumulative.value)));
        note.replaceChildren(
            el('p', { class: 'versus' }, result.reference ? a.heroIndex(result.benchmark, f.change(result.reference.cumulative.value)) : a.heroNoIndex),
            el('p', {}, a.heroCaveat));
        const size = Math.round(Math.min(width, 660));
        const list = result.holdings.map(h => a.printItem(h.symbol, f.percent(h.weight), h.riskShare.value === null ? '' : f.percent(h.riskShare.value))).join('. ');
        print.replaceChildren(fingerprint(result, size, a.printLabel(list), f));
        key.replaceChildren(
            el('h2', {}, a.printTitle),
            el('ul', { class: 'key-list' }, ...a.printKey.map(([kind, text]) => el('li', { class: `k-${kind}` }, svg('svg', { viewBox: '0 0 20 22', 'aria-hidden': 'true' }, svg('path', { d: KEYS[kind] })), text))),
            el('div', { class: 'pick-box' }, el('p', { class: 'pick' }, a.printPick),
                el('div', { class: 'pick-list' }, ...result.holdings.map(h => el('button', { type: 'button', 'data-symbol': h.symbol, 'data-pick': '' }, h.symbol)))));
        return;
    }
    headline.replaceChildren(el('span', { class: 'statement' }, statement));
    // L'emplacement est masqué quand le formulaire de clé est affiché.
    print.replaceChildren(...(width > 0 ? [blankFingerprint(Math.round(Math.min(width, 560)))] : []));
    print.classList.toggle('busy', loading);
    key.replaceChildren();
}

export function renderBlocked(note, result, a, f, actions) {
    const removable = result.reasons.filter(r => ['ASSET_MISSING', 'FX_MISSING'].includes(r.code));
    note.replaceChildren(el('div', { class: 'blocked', role: 'alert' },
        removable.length ? el('p', {}, a.blockedIntro) : null,
        el('ul', {}, ...result.reasons.map(r => el('li', {}, a.blocked[r.code](r, f)))),
        removable.length ? el('p', { class: 'choices' }, ...removable.map(r =>
            el('button', { type: 'button', class: 'button quiet', onclick: () => actions.exclude(r.symbol) }, a.exclude(r.symbol)))) : null));
}
