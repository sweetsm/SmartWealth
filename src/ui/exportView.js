import { fileName, toCsv } from '../export/csv.js';
import { holdingTable, indicatorTable, simulationTable, weeklyTable } from '../export/tables.js';
import { el } from './dom.js';

// Les tableaux sont préparés à l'affichage, pour annoncer leur taille, et écrits au clic.
export function renderExports(node, context, a, onDone) {
    const { result, comparison, shock, replays, mode, language } = context;
    const x = a.csv;
    const shared = { result, comparison, shock, replays, x, a, nature: x.natures[mode], metricName: key => (key === 'largest' ? a.lab.largest : a.metrics[key][0]) };
    const tables = { indicators: indicatorTable(shared), holdings: holdingTable(shared), weekly: weeklyTable(shared), simulation: simulationTable(shared) };
    node.replaceChildren(...Object.entries(tables).map(([kind, table]) => {
        const [name, text] = a.exports.files[kind];
        return el('li', {}, el('button', { type: 'button', 'data-file': kind, 'aria-label': a.exports.download(name), onclick: () => {
            save(fileName(kind, { mode, last: result.last, language }), toCsv(table.headers, table.rows, language));
            onDone(name);
        } }, el('strong', {}, name), el('span', { class: 'sub' }, text), el('span', { class: 'file-size' }, a.exports.rows(table.rows.length))));
    }));
}

function save(name, content) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = el('a', { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
