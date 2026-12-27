import { el } from './dom.js';
import { tell } from './decisionText.js';

// Un registre : la conclusion d'abord, les preuves à l'ouverture. Un seul constat ouvert à la fois.
export function renderDecision(node, quiet, rules, d, f, context, opened, onOpen) {
    const fired = rules.filter(r => r.fired);
    const calm = rules.filter(r => !r.fired);
    const current = fired.some(r => r.code === opened) ? opened : opened === null ? null : fired[0]?.code;
    node.replaceChildren(...fired.map(r => {
        const text = tell(r, d, f, context);
        const block = el('details', { class: 'finding', name: 'finding', open: r.code === current ? '' : null, 'data-code': r.code },
            el('summary', {},
                el('span', { class: 'finding-figure' }, text.figure, text.unit ? el('span', { class: 'unit' }, ` ${text.unit}`) : null),
                el('h3', {}, text.claim)),
            el('div', { class: 'finding-body' },
                el('div', { class: 'finding-figures' }, el('h4', {}, d.parts.figures), el('dl', {}, ...text.figures.map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value))))),
                el('div', {}, el('h4', {}, d.parts.meaning), el('p', {}, text.meaning)),
                el('div', {}, el('h4', {}, d.parts.limit), el('p', {}, text.limit)),
                el('p', { class: 'finding-question' }, el('span', { class: 'sr-only' }, `${d.parts.question}, `), text.question),
                el('p', { class: 'finding-rule' }, el('strong', {}, d.parts.rule), ' ', text.rule ?? d.always, ' ', el('a', { href: `#${r.section}`, 'aria-label': `${d.link}, ${text.claim}` }, d.link))));
        block.addEventListener('toggle', () => { if (block.open) onOpen(r.code); });
        block.querySelector('summary').addEventListener('click', () => { if (block.open) onOpen(null); });
        return block;
    }));
    quiet.hidden = calm.length === 0;
    quiet.replaceChildren(el('summary', {}, d.quiet(calm.length)),
        el('ul', {}, ...calm.map(r => { const text = tell(r, d, f, context); return el('li', {}, text.rule, ' ', el('span', { class: 'sub' }, text.state)); })));
}
