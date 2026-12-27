// Places prises en charge. Une autre place est refusée plutôt que mal convertie
// (Londres, par exemple, cote en pence).
const SUFFIXES = { TRT: 'CAD', TRV: 'CAD' };

export function currencyOf(symbol) {
    const dot = symbol.lastIndexOf('.');
    if (dot === -1) return 'USD';
    const suffix = symbol.slice(dot + 1);
    if (/^[A-Z]$/.test(suffix)) return 'USD';
    return SUFFIXES[suffix] ?? null;
}
