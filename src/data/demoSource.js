import { toWeekly } from './parse.js';
import { DataError } from './errors.js';

// Données simulées par python/generate_demo.py. Elles suivent le même traitement que les vraies.
export function createDemoSource(dataset) {
    if (dataset?.simulated !== true) throw new DataError('BAD_RESPONSE');
    const asOf = new Date(`${dataset.asOf}T12:00:00Z`);
    asOf.setUTCDate(asOf.getUTCDate() + 1);

    function build(symbol) {
        const item = dataset.series.find(s => s.symbol === symbol);
        if (!item) throw new DataError('UNKNOWN_SYMBOL', symbol);
        const rows = item.rows.map(([date, close, adjClose, dividend]) => ({ date, close, adjClose, dividend }));
        const { points, dropped } = toWeekly(rows, asOf);
        return {
            symbol, name: item.name, currency: item.currency, kind: item.kind,
            source: 'simulated', fetchedAt: null, fromCache: false, expired: false, dropped, points
        };
    }

    return {
        mode: 'demo',
        benchmark: dataset.benchmark,
        asOf: dataset.asOf,
        symbols: dataset.series.filter(s => s.kind === 'asset').map(s => s.symbol),
        portfolio: dataset.portfolio,
        getSeries: async symbol => build(symbol),
        getFx: async (from, to) => build(`${from}/${to}`),
        requestsToday: () => 0
    };
}
