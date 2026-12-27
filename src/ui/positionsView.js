import { el } from './dom.js';

export function renderPositions(list, positions, series, weights, t, a, format, { onRemove, onShares }) {
    const bySymbol = new Map(series.map(s => [s.symbol, s]));
    if (positions.length === 0) {
        list.replaceChildren(el('li', { class: 'none' }, t.emptyPortfolio));
        return;
    }
    list.replaceChildren(...positions.map(position => {
        const { symbol, shares, buyPrice } = position;
        const item = bySymbol.get(symbol);
        const last = item?.points.at(-1);
        const weight = weights.get(symbol);
        const price = value => (item ? format.money(value, item.currency) : format.quantity(value));
        return el('li', { class: 'position', 'data-symbol': symbol },
            el('div', { class: 'who' }, el('strong', {}, symbol), el('span', { class: 'sub' }, item && item.name !== symbol ? item.name : '')),
            el('label', { class: 'shares' }, el('span', { class: 'sr-only' }, a.sharesOf(symbol)),
                el('input', { inputmode: 'decimal', autocomplete: 'off', value: format.input(shares), onchange: event => onShares(symbol, event.target.value) })),
            el('div', { class: 'prices' }, el('span', {}, last ? a.priceNow(price(last.close)) : t.unavailable),
                el('span', { class: 'sub' }, buyPrice === null ? `${t.positionColumns[2]}${a.colon}${t.unknown.toLowerCase()}` : a.bought(price(buyPrice)))),
            el('div', { class: 'worth' }, el('strong', {}, last ? price(last.close * shares) : t.unavailable),
                weight === undefined ? null : el('span', { class: 'share-bar', '--w': weight.toFixed(4) }, format.percent(weight))),
            el('button', { type: 'button', class: 'link', 'aria-label': t.removeLabel(symbol), onclick: () => onRemove(symbol) }, t.remove));
    }));
}

// Bande de la valeur : la largeur de chaque segment est le poids du titre.
export function renderRibbon(node, holdings, format, a) {
    node.hidden = holdings.length === 0;
    node.replaceChildren(...holdings.map(h => el('button', { type: 'button', class: 'segment', 'data-symbol': h.symbol, 'data-pick': '', '--w': h.weight.toFixed(4), '--texture': `${Math.round(10 + (h.volatility.value ?? 0.2) * 60)}px`, 'aria-label': a.printItem(h.symbol, format.percent(h.weight), '') },
        el('span', {}, h.symbol.replace('.SIM', '')), el('span', {}, format.percent(h.weight)))));
}
