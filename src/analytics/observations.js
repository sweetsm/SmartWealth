import { RULES } from '../config.js';

// Règles de la synthèse. Chaque règle lit des résultats déjà calculés et répond par des faits :
// { code, section, fired, facts, threshold }. Les phrases sont écrites ailleurs, dans les deux langues.
// Ce sont des descriptions : aucune règle ne dit d'acheter ou de vendre.
const Z95 = 1.96;

const rule = (code, section, fired, facts, threshold = null) => ({ code, section, fired, facts, threshold });

function comparison({ relative }) {
    if (relative.excess.value === null) return null;
    const gap = relative.sharpeGap;
    const facts = { excess: relative.excess.value, sharpeGap: gap.value, margin: null, verdict: null };
    if (gap.value !== null) {
        facts.margin = Z95 * gap.standardError;
        const size = Math.abs(gap.value);
        // « edge » : au-delà de la marge, mais de moins d'un quart. Un tel résultat change facilement avec la période.
        facts.verdict = size <= facts.margin ? 'inside' : size <= 1.25 * facts.margin ? 'edge' : 'clear';
    }
    return rule('COMPARISON', 'performance', true, facts);
}

function riskDriver({ holdings }) {
    if (holdings.length < 2 || holdings.some(h => h.riskShare.value === null)) return null;
    const top = holdings.reduce((a, b) => (b.riskShare.value - b.weight > a.riskShare.value - a.weight ? b : a));
    return rule('RISK_DRIVER', 'risk', top.riskShare.value - top.weight >= RULES.riskOverWeight,
        { symbol: top.symbol, weight: top.weight, share: top.riskShare.value, volatility: top.volatility.value, over: top.riskShare.value - top.weight }, RULES.riskOverWeight);
}

function worstFall({ portfolio, reference }) {
    const { value, peak, trough, recovery } = portfolio.drawdown;
    if (value === 0) return null;
    return rule('WORST_FALL', 'performance', true, { value, peak, trough, recovery, reference: reference?.drawdown.value ?? null });
}

function declineNow({ series, weeks }) {
    const depth = series.depth.at(-1);
    const since = weeks[series.depth.findLastIndex(d => d === 0)];
    return rule('DECLINE_NOW', 'performance', depth <= -RULES.currentDecline, { depth, since }, RULES.currentDecline);
}

function largePosition({ holdings, concentration }) {
    if (holdings.length < 2) return null;
    const top = holdings.reduce((a, b) => (b.weight > a.weight ? b : a));
    return rule('LARGE_POSITION', 'portfolio', concentration.largest >= RULES.largestWeight, { symbol: top.symbol, weight: top.weight }, RULES.largestWeight);
}

function closestPair({ holdings, correlation }) {
    let closest = null;
    correlation?.forEach((row, i) => row.forEach((value, j) => {
        if (j < i && value !== null && (closest === null || value > closest.value)) closest = { a: holdings[j].symbol, b: holdings[i].symbol, value };
    }));
    return closest;
}

function spread(result) {
    const { holdings, concentration } = result;
    if (holdings.length < 2) return null;
    return rule('SPREAD', 'diversification', true, { count: holdings.length, effective: concentration.effectiveHoldings, largest: concentration.largest, closest: closestPair(result), ratio: result.diversification.value });
}

function closePair(result) {
    const closest = closestPair(result);
    return closest && rule('CLOSE_PAIR', 'diversification', closest.value >= RULES.closePair, closest, RULES.closePair);
}

function currency({ holdings, base }) {
    const foreign = holdings.filter(h => h.currency !== base);
    const weight = foreign.reduce((total, h) => total + h.weight, 0);
    return rule('CURRENCY', 'portfolio', weight >= RULES.foreignCurrency, { weight, base, currencies: [...new Set(foreign.map(h => h.currency))] }, RULES.foreignCurrency);
}

function volatilityShift({ portfolio, series }) {
    const recent = series.volatility.at(-1)?.value;
    const usual = portfolio.volatility.value;
    // Sur six mois, les deux mesures porteraient sur les mêmes semaines.
    if (recent === undefined || !(usual > 0) || series.volatility.length < 27) return null;
    const ratio = recent / usual;
    return rule('VOLATILITY_SHIFT', 'indicators', ratio >= RULES.volatilityShift || ratio <= 1 / RULES.volatilityShift, { recent, usual, ratio }, RULES.volatilityShift);
}

function marketLink({ relative }) {
    const { value, explained } = relative.beta;
    if (value === null || explained === null) return null;
    return rule('MARKET_LINK', 'indicators', explained >= RULES.marketExplained, { beta: value, explained }, RULES.marketExplained);
}

function dataState(reports) {
    if (reports.length === 0) return null;
    const flagged = reports.filter(r => r.status !== 'ready').map(r => r.symbol);
    return rule('DATA', 'quality', true, { total: reports.length, flagged });
}

// Toutes les règles applicables, déclenchées ou non.
export function review(result, reports = []) {
    if (result.status !== 'ok') return [];
    return [
        comparison(result), riskDriver(result), marketLink(result), declineNow(result), worstFall(result), volatilityShift(result),
        spread(result), closePair(result), largePosition(result), currency(result), dataState(reports)
    ].filter(Boolean);
}

export const observe = (result, reports = []) => review(result, reports).filter(r => r.fired);
