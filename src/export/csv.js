// Écriture CSV. En français, Excel attend « ; » et la virgule décimale ; en anglais, « , » et le point.
export const CSV_STYLE = Object.freeze({ fr: { separator: ';', decimal: ',' }, en: { separator: ',', decimal: '.' } });

function cell(value, { separator, decimal }) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) return '';
        const digits = Math.abs(value) < 1e-12 ? '0' : String(Number(value.toPrecision(10)));
        return digits.replace('.', decimal);
    }
    // Un texte qui commence ainsi serait exécuté comme une formule par un tableur.
    const plain = String(value).replaceAll('\u00a0', ' ');
    const text = /^[=+\-@\t\r]/.test(plain) ? `'${plain}` : plain;
    return text.includes(separator) || /["\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(headers, rows, language) {
    const style = CSV_STYLE[language];
    // Le marqueur du début indique UTF-8 à Excel ; sans lui, les accents seraient illisibles.
    return `\uFEFF${[headers, ...rows].map(row => row.map(v => cell(v, style)).join(style.separator)).join('\r\n')}\r\n`;
}

export function fileName(kind, { mode, last, language }) {
    return `smartwealth_${kind}_${mode === 'demo' ? 'demo' : 'live'}_${last}_${language}.csv`;
}
