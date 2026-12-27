// Position : { symbol, shares, buyPrice }. buyPrice est dans la devise de cotation, null si inconnu.

const isPositive = value => typeof value === 'number' && Number.isFinite(value) && value > 0;

export function normalizePositions(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
        .map(item => (typeof item === 'string' ? { symbol: item, shares: 1, buyPrice: null } : item))
        .filter(item => item && typeof item.symbol === 'string' && isPositive(item.shares) &&
            (item.buyPrice === null || isPositive(item.buyPrice)))
        .map(({ symbol, shares, buyPrice }) => ({ symbol, shares, buyPrice }));
}

// Rachat d'un titre : prix moyen pondéré. Si un des deux prix est inconnu, le coût total l'est aussi.
export function addPosition(positions, added) {
    const existing = positions.find(p => p.symbol === added.symbol);
    if (!existing) return [...positions, { ...added }];

    const shares = existing.shares + added.shares;
    const buyPrice = existing.buyPrice === null || added.buyPrice === null
        ? null
        : (existing.shares * existing.buyPrice + added.shares * added.buyPrice) / shares;
    return positions.map(p => (p === existing ? { symbol: p.symbol, shares, buyPrice } : p));
}

export function removePosition(positions, symbol) {
    return positions.filter(p => p.symbol !== symbol);
}

export function updateShares(positions, symbol, sharesText) {
    const shares = parseNumber(sharesText);
    if (!isPositive(shares)) return { error: 'INVALID_SHARES' };
    return { positions: positions.map(p => (p.symbol === symbol ? { ...p, shares } : p)) };
}

function parseNumber(text) {
    const clean = String(text).trim().replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    return clean === '' ? null : Number(clean);
}

export function parsePositionInput(symbolText, sharesText, priceText) {
    const symbol = String(symbolText).trim().toUpperCase();
    const shares = parseNumber(sharesText);
    const buyPrice = parseNumber(priceText);

    if (!/^[A-Z0-9.\-]{1,12}$/.test(symbol)) return { error: 'INVALID_SYMBOL' };
    if (!isPositive(shares)) return { error: 'INVALID_SHARES' };
    if (buyPrice !== null && !isPositive(buyPrice)) return { error: 'INVALID_PRICE' };
    return { position: { symbol, shares, buyPrice } };
}

// La version 1 pouvait enregistrer un prix de démonstration comme prix d'achat réel.
const V1_DEMO_PRICES = { AAPL: 230.10, MSFT: 415.50, GOOGL: 170.00, AMZN: 205.30, NVDA: 140.25, TSLA: 250.80, SHOP: 105.40 };

export function migrateV1(raw) {
    const suspicious = [];
    const positions = normalizePositions(raw).map(p => {
        if (p.buyPrice === null || p.buyPrice !== V1_DEMO_PRICES[p.symbol]) return p;
        suspicious.push(p.symbol);
        return { ...p, buyPrice: null };
    });
    return { positions, suspicious };
}
