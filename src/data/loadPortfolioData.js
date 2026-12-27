import { DataError } from './errors.js';

// Charge les actifs, l'indice de référence et les taux de change nécessaires.
// Une série en échec est signalée : elle n'est ni remplacée ni estimée.
export async function loadPortfolioData(source, symbols, baseCurrency, onProgress = () => {}) {
    const series = [];
    const errors = [];
    let done = 0;
    let total = 0;

    async function collect(id, load) {
        try {
            const item = await load();
            series.push(item);
            return item;
        } catch (error) {
            errors.push({ symbol: id, code: error instanceof DataError ? error.code : 'UNEXPECTED' });
            if (!(error instanceof DataError)) console.error(error);
            return null;
        } finally {
            onProgress(++done, total);
        }
    }

    const wanted = [...new Set([...symbols, source.benchmark])];
    total += wanted.length;
    const loaded = await Promise.all(wanted.map(symbol => collect(symbol, () => source.getSeries(symbol))));

    const foreign = new Set(loaded.filter(Boolean).map(s => s.currency).filter(c => c !== baseCurrency));
    total += foreign.size;
    await Promise.all([...foreign].map(c => collect(`${c}/${baseCurrency}`, () => source.getFx(c, baseCurrency))));

    return { series, errors };
}
