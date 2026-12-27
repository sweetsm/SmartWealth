import { STRESS } from '../config.js';
import { fingerprint } from '../charts/fingerprint.js';
import { fullScale } from '../charts/fingerprintGeometry.js';
import { effectsChart, pathsChart, replayChart, shockChart, weave } from '../charts/scenarioCharts.js';
import { replay, stress, validShock } from '../scenario/stress.js';
import { equalWeights, setWeight, transfer } from '../scenario/weights.js';
import { el } from './dom.js';

const TAU = 2 * Math.PI;
const $ = id => document.getElementById(id);
export const START_SHOCK = Object.freeze({ market: -0.2, symbol: null, own: 0, currency: 0 });

export const verdictOf = ({ changed, gap }) => {
    if (!changed) return 'same';
    if (gap.value === null) return 'none';
    const margin = 1.96 * gap.standardError;
    return Math.abs(gap.value) <= margin ? 'inside' : Math.abs(gap.value) <= 1.25 * margin ? 'edge' : 'clear';
};

export function metricPrinter(f) {
    const percent = v => f.percent(v);
    const change = v => f.change(v);
    const ratio = v => f.ratio(v);
    return { cumulative: change, annualized: change, drawdown: change, volatility: percent, largest: percent, sharpe: ratio, beta: ratio, effective: ratio, diversification: ratio };
}
export const isShare = key => ['cumulative', 'annualized', 'drawdown', 'volatility', 'largest'].includes(key);

// L'atelier garde son propre état. Il appelle onWeights et onShock, et ne touche jamais aux positions.
export function createLab({ onWeights, onShock, onReset }) {
    let now = null;
    let drag = null;

    // --- Empreinte : déplacer une frontière ---
    const borderShift = (index, angle) => {
        const { weights } = now.comparison;
        const before = weights.slice(0, index + 1).reduce((a, b) => a + b, 0);
        let turn = (angle + Math.PI / 2) / TAU;
        turn -= Math.floor(turn);
        // Au plus près de la position actuelle, pour franchir le haut du cercle sans saut.
        if (turn - before > 0.5) turn -= 1;
        if (before - turn > 0.5) turn += 1;
        return transfer(weights, index + 1, index, turn - before);
    };
    const angleAt = event => {
        const box = $('labScenario').querySelector('svg').getBoundingClientRect();
        return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2);
    };
    const shockAt = event => Math.round(Math.min(STRESS.market.max, Math.max(STRESS.market.min, now.shock.toValue(event.clientX))) * 100) / 100;

    $('labScenario').addEventListener('pointerdown', event => {
        const handle = event.target.closest('.handle');
        if (!handle) return;
        event.preventDefault();
        event.stopPropagation();
        drag = { kind: 'border', index: Number(handle.dataset.border) };
        handle.focus({ preventScroll: true });
    });
    $('shockBox').addEventListener('pointerdown', event => {
        if (!now?.shock || event.button > 0) return;
        event.preventDefault();
        drag = { kind: 'shock' };
        onShock({ market: shockAt(event) });
        focusGrip();
    });
    let frame = 0;
    addEventListener('pointermove', event => {
        if (!drag) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            if (drag?.kind === 'border') onWeights(borderShift(drag.index, angleAt(event)));
            else if (drag?.kind === 'shock') onShock({ market: shockAt(event) });
        });
    });
    for (const name of ['pointerup', 'pointercancel']) addEventListener(name, () => { drag = null; });

    $('labScenario').addEventListener('keydown', event => {
        const handle = event.target.closest('.handle');
        const step = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: 0.05, PageDown: -0.05, Home: -1, End: 1 }[event.key];
        if (!handle || step === undefined) return;
        event.preventDefault();
        const index = Number(handle.dataset.border);
        onWeights(transfer(now.comparison.weights, index + 1, index, step));
    });
    const focusGrip = () => $('shockBox').querySelector('.grip')?.focus({ preventScroll: true });
    $('shockBox').addEventListener('keydown', event => {
        const step = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: 0.05, PageDown: -0.05 }[event.key];
        const target = event.key === 'Home' ? STRESS.market.min : event.key === 'End' ? STRESS.market.max : step === undefined ? null : now.shockState.market + step;
        if (target === null) return;
        event.preventDefault();
        onShock({ market: Math.round(Math.min(STRESS.market.max, Math.max(STRESS.market.min, target)) * 100) / 100 });
        focusGrip();
    });
    $('labReset').addEventListener('click', onReset);
    $('labEqual').addEventListener('click', () => onWeights(equalWeights(now.comparison.weights.length)));
    $('labInitial').addEventListener('click', () => onWeights(null));
    $('presets').addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button) onShock({ market: Number(button.value) });
    });
    const readExtra = () => {
        const number = id => Number(($(id).value.trim() || '0').replace(',', '.').replace('\u2212', '-')) / 100;
        const next = { symbol: $('ownSymbol').value || null, own: number('ownAmount'), currency: number('fxAmount') };
        const valid = validShock({ market: 0, ...next });
        $('shockError').hidden = valid;
        if (valid) onShock(next);
    };
    for (const id of ['ownSymbol', 'ownAmount', 'fxAmount']) $(id).addEventListener('change', readExtra);

    return {
        render({ comparison, shock, mode, a, f }) {
            const t = { ...a, ...a.lab };
            const failed = comparison.status !== 'ok';
            $('labBody').hidden = failed;
            $('labStatus').textContent = failed ? t.blocked : comparison.changed ? t.changed(f.percent(comparison.turnover)) : t.untouched;
            if (failed) return;
            now = { comparison, shockState: shock, shock: null };
            $('labReset').disabled = !comparison.changed && Object.keys(START_SHOCK).every(k => shock[k] === START_SHOCK[k]);
            $('labInitial').disabled = !comparison.changed;
            $('labHistoryNote').textContent = mode === 'demo' ? t.historyDemo : t.historyNote;
            renderWeights(comparison, t, f);
            renderEffects(comparison, t, a, f);
            renderShock(comparison, shock, t, f);
            renderReplays(comparison, t, f);
            $('labAssumptions').replaceChildren(...t.assumptions.map(([name, text]) => el('div', {}, el('dt', {}, name), el('dd', {}, text))));
        }
    };

    function renderWeights({ initial, scenario, weights, changed }, t, f) {
        const focused = document.activeElement?.closest?.('.handle')?.dataset.border;
        const several = weights.length > 1;
        const size = Math.round(Math.min(520, Math.max(240, $('labInitialPrint').clientWidth)));
        const scale = fullScale(initial.holdings, scenario.holdings);
        const list = result => result.holdings.map(h => t.printItem(h.symbol, f.percent(h.weight), h.riskShare.value === null ? '' : f.percent(h.riskShare.value))).join('. ');
        $('labInitialPrint').replaceChildren(fingerprint(initial, size, t.printLabel(t.initial, list(initial)), f, { scale }));
        $('labScenario').replaceChildren(fingerprint(scenario, size, t.printLabel(t.scenario, list(scenario)), f, { scale, handles: several ? { name: t.handle, value: t.handleValue } : null }));
        if (focused !== undefined) $('labScenario').querySelector(`[data-border="${focused}"]`)?.focus({ preventScroll: true });
        $('labHint').textContent = several ? t.weightsHint : t.single;
        $('labWeave').replaceChildren(weave(initial.holdings, scenario.holdings, { width: $('labWeave').clientWidth, label: t.weaveLabel }));

        const active = document.activeElement?.dataset?.weight;
        $('labWeights').replaceChildren(...initial.holdings.map((h, i) => {
            const input = el('input', { type: 'number', min: 0, max: 100, step: 1, value: Number((weights[i] * 100).toFixed(1)), 'data-weight': i, 'aria-label': t.weightOf(h.symbol), disabled: several ? null : '', onchange: event => {
                const value = event.target.valueAsNumber;
                if (Number.isFinite(value)) onWeights(setWeight(weights, i, value / 100));
                else event.target.value = Number((weights[i] * 100).toFixed(1));
            } });
            const moved = weights[i] - h.weight;
            return el('div', { class: 'dose', 'data-symbol': h.symbol },
                el('span', { class: 'dose-name' }, h.symbol),
                el('span', { class: 'dose-field' }, input, el('span', { 'aria-hidden': 'true' }, '%')),
                el('span', { class: 'sub' }, `${t.initial} ${f.percent(h.weight)}`), changed && Math.abs(moved) >= 5e-4 ? el('span', { class: moved > 0 ? 'more' : 'less' }, f.points(moved)) : null);
        }));
        if (active !== undefined) $('labWeights').querySelector(`[data-weight="${active}"]`)?.focus({ preventScroll: true });
    }

    function renderEffects(comparison, t, a, f) {
        const print = metricPrinter(f);
        const show = (metric, key) => (metric.value === null ? el('span', { class: 'why' }, a.reasons[metric.reason](metric)) : print[key](metric.value));
        const head = el('div', { class: 'swap swap-head', role: 'row' }, ...t.rowHead.map(name => el('span', { role: 'columnheader' }, name)));
        $('labRows').replaceChildren(head, ...comparison.rows.map(r => el('div', { class: `swap ${r.change !== null && Math.abs(r.change) > 5e-4 ? 'moved' : ''}`, role: 'row' },
            el('span', { class: 'swap-name', role: 'rowheader' }, r.key === 'largest' ? t.largest : a.metrics[r.key][0]),
            el('span', { role: 'cell' }, show(r.from, r.key)), el('span', { class: 'swap-to', role: 'cell' }, show(r.to, r.key)),
            el('span', { class: 'swap-change', role: 'cell' }, r.change === null ? '' : isShare(r.key) ? f.points(r.change) : f.signed(r.change)))));
        $('gapFill').hidden = !comparison.changed;
        const verdict = verdictOf(comparison);
        $('labVerdict').textContent = ['same', 'none'].includes(verdict) ? t.verdict[verdict] : t.verdict[verdict](f.signed(comparison.gap.value), f.ratio(1.96 * comparison.gap.standardError));
        pathsChart($('labPaths'), comparison, { t, f, width: $('labPaths').clientWidth, onRead: r => {
            const items = [['week', t.readWeek, f.date(r.week)], ['before', t.initial, f.change(r.before)], ...(comparison.changed ? [['after', t.scenario, f.change(r.after)], ['depth', t.columns[2] && t.rowHead[3], f.points(r.after - r.before)]] : [])];
            $('labReadout').replaceChildren(...items.map(([kind, name, value]) => el('div', { class: `read ${kind}` }, el('dt', {}, name), el('dd', {}, value))));
            if (r.spoken) $('labSpoken').textContent = items.map(([, name, value]) => `${name} ${value}`).join(', ');
        } });
    }

    function renderShock({ initial, scenario, changed }, shock, t, f) {
        const hadFocus = $('shockBox').contains(document.activeElement);
        const result = kind => (kind === 'before' ? initial : scenario);
        const before = stress(initial, shock);
        const after = stress(scenario, shock);
        const missing = before.value === null ? before : null;
        $('shockWhy').hidden = !missing;
        if (missing) {
            $('shockWhy').textContent = t.reasons[missing.reason](missing);
            $('shockBox').replaceChildren();
        } else if (stress(initial, { ...shock, market: -0.1 }).value !== null) {
            now.shock = shockChart({ limits: STRESS.market, value: shock.market, changed, project: (kind, market) => stress(result(kind), { ...shock, market }) }, { t, f, width: $('shockBox').clientWidth });
            $('shockBox').replaceChildren(now.shock.chart);
            if (hadFocus) focusGrip();
        } else {
            const reason = stress(initial, { ...shock, market: -0.1 });
            $('shockWhy').hidden = false;
            $('shockWhy').textContent = t.reasons[reason.reason](reason);
            $('shockBox').replaceChildren();
        }
        $('presets').replaceChildren(...[-0.1, -0.2, -0.35, 0].map(v => el('button', { type: 'button', value: v, 'aria-pressed': String(shock.market === v), disabled: now.shock ? null : '' }, f.wholePercent(v))));
        const foreign = initial.holdings.some(h => h.currency !== initial.base);
        $('ownSymbol').replaceChildren(el('option', { value: '' }, t.none), ...initial.holdings.map(h => el('option', { value: h.symbol }, h.symbol)));
        $('ownSymbol').value = shock.symbol ?? '';
        $('ownAmount').value = shock.own ? f.input(shock.own * 100) : '';
        $('ownAmount').disabled = !shock.symbol;
        $('fxAmount').value = shock.currency ? f.input(shock.currency * 100) : '';
        $('fxAmount').disabled = !foreign;
        $('fxLabel').textContent = foreign ? t.fxAmount(initial.base) : t.fxNone(initial.base);
        $('shockError').hidden = true;
        $('shockResult').replaceChildren(...(missing ? [] : [[t.initial, before, 'before'], ...(changed ? [[t.scenario, after, 'after']] : [])].map(([name, r, kind]) =>
            el('div', { class: `blow ${kind}` }, el('dt', {}, name), el('dd', {}, f.change(r.value), el('span', { class: 'sub' }, t.margin(f.percent(r.margin))))))));
        $('effectsBox').replaceChildren(...(missing ? [] : [effectsChart(before.effects, after.effects, { width: $('effectsBox').clientWidth, t, f, changed })]));
        $('effectsNote').textContent = changed ? t.effectsNote : '';
    }

    function renderReplays({ initial, scenario, changed }, t, f) {
        const all = STRESS.windows.map(span => [span, replay(initial, scenario, span)]);
        const values = all.flatMap(([, r]) => (r ? [r.index, r.initial, r.scenario] : [])).filter(v => v !== null);
        const scale = [Math.min(0, ...values), Math.max(0, ...values)];
        $('replayNote').textContent = t.replayNote(initial.referencePath ? 'index' : 'portfolio');
        $('replays').replaceChildren(...all.map(([span, r]) => el('div', { class: 'replay-item' },
            el('h4', {}, t.replaySpan(span)), el('p', { class: 'sub' }, r ? t.replayDates(f.date(r.start), f.date(r.end)) : t.replayNone), el('div', { class: 'chart' }))));
        all.forEach(([, r], i) => {
            const box = $('replays').children[i].querySelector('.chart');
            if (r) box.append(replayChart(r, scale, { width: box.clientWidth, f, t, changed }));
        });
    }
}
