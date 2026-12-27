import { API, ASSUMPTIONS, STRESS } from '../config.js';
import { analyzePortfolio, validRiskFree } from '../analytics/analyze.js';
import { review } from '../analytics/observations.js';
import { performanceChart } from '../charts/performance.js';
import { createAlphaVantage } from '../data/alphaVantage.js';
import { latestCompleteWeek } from '../data/calendar.js';
import { createDemoSource } from '../data/demoSource.js';
import { loadPortfolioData } from '../data/loadPortfolioData.js';
import { createKeyStore, safeStorage } from '../data/storage.js';
import { addPosition, migrateV1, normalizePositions, parsePositionInput, removePosition, updateShares } from '../portfolio/positions.js';
import { assessSeries, commonPeriod } from '../quality/checks.js';
import { buildReport } from '../report/reportView.js';
import { compareWeights } from '../scenario/compare.js';
import { replay } from '../scenario/stress.js';
import { sameWeights } from '../scenario/weights.js';
import { ANALYSIS_TEXT } from './analysisText.js';
import { DECISION_TEXT } from './decisionText.js';
import { renderDecision } from './decisionView.js';
import { el, transition } from './dom.js';
import { renderExports } from './exportView.js';
import { createFormat } from './format.js';
import { renderBlocked, renderHero } from './heroView.js';
import { TEXT } from './i18n.js';
import { explain, renderLedger } from './ledgerView.js';
import { activate, watchChapters, watchLinks } from './linking.js';
import { renderPositions, renderRibbon } from './positionsView.js';
import { renderPeriods, renderPerformanceNotes, renderPerformanceTable, renderReadout } from './performanceView.js';
import { renderQuality } from './qualityView.js';
import { renderDiversification, renderRisk } from './riskView.js';
import { START_SHOCK, createLab } from './scenarioView.js';

const $ = id => document.getElementById(id);

function browserStorage(name) {
    try { return window[name]; } catch { return null; }
}
const local = safeStorage(browserStorage('localStorage'));
const session = safeStorage(browserStorage('sessionStorage'));
const keys = createKeyStore(session, local);

const requested = new URLSearchParams(location.search).get('lang') ?? local.get('sw2:language') ?? navigator.language;
const state = {
    language: String(requested).startsWith('en') ? 'en' : 'fr',
    mode: local.get('sw2:mode') === 'live' ? 'live' : 'demo',
    base: ASSUMPTIONS.baseCurrencies.includes(local.get('sw2:base')) ? local.get('sw2:base') : 'USD',
    positions: [],
    period: 156,
    riskFree: null,
    riskFreeError: false,
    // Exclusions gardées en mémoire seulement : elles ne peuvent pas être oubliées d'une visite à l'autre.
    excluded: new Set(),
    data: null,
    loading: false,
    progress: null,
    selected: null,
    removed: null,
    message: null,
    keyRejected: false,
    finding: undefined,
    // Scénario en mémoire seulement. Il ne touche jamais aux positions.
    scenario: { weights: null, symbols: '', shock: START_SHOCK }
};

const live = createAlphaVantage({ getKey: keys.get, storage: local });
let demo = null;
let run = 0;
let lab = null;
// Dernière analyse complète, réutilisée par l'atelier, les exports et le rapport.
let latest = null;

const source = () => (state.mode === 'demo' ? demo : live);
// Un portefeuille par mode : la démonstration ne peut pas modifier les vraies positions.
const portfolioKey = () => `sw2:${state.mode}:portfolio`;

function readPositions() {
    const saved = local.get(portfolioKey());
    if (saved) return normalizePositions(saved);
    if (state.mode === 'demo') return normalizePositions(demo.portfolio);

    const old = local.get('portfolio');
    if (!old) return [];
    const { positions, suspicious } = migrateV1(old);
    if (positions.length) state.message = t => t.migrated(suspicious);
    return positions;
}

const rateKey = () => `sw2:${state.mode}:riskFree:${state.base}`;

function readRiskFree() {
    const rate = local.get(rateKey()) ?? ASSUMPTIONS.riskFreeAnnual[state.mode];
    state.riskFree = validRiskFree(rate) ? rate : null;
    state.riskFreeError = false;
    $('riskFree').value = state.riskFree === null ? '' : createFormat(state.language).input(state.riskFree * 100);
}

function savePositions(positions) {
    state.positions = positions;
    local.set(portfolioKey(), positions);
}

async function refresh() {
    const current = ++run;
    state.data = null;
    state.progress = null;
    const needsKey = state.mode === 'live' && !keys.get();
    state.loading = !needsKey && state.positions.length > 0;
    render();
    if (!state.loading) return;

    const data = await loadPortfolioData(source(), state.positions.map(p => p.symbol), state.base, (done, total) => {
        if (current !== run) return;
        state.progress = { done, total };
        if (state.mode === 'live') renderProgress();
    });
    // Une réponse arrivée après un changement de mode ou de portefeuille est ignorée.
    if (current !== run) return;
    state.data = data;
    state.loading = false;
    if (data.errors.some(e => e.code === 'INVALID_KEY')) {
        keys.clear();
        state.keyRejected = true;
    }
    render();
}

function setMode(mode) {
    state.mode = mode;
    state.message = null;
    local.set('sw2:mode', mode);
    state.excluded.clear();
    state.selected = null;
    state.removed = null;
    state.keyRejected = false;
    resetScenario();
    readRiskFree();
    state.positions = readPositions();
    refresh();
}

function statement(t, a, result) {
    if (state.mode === 'live' && !keys.get()) return t.headlineKey;
    if (state.positions.length === 0) return t.headlineEmpty;
    if (state.loading) return t.loading;
    if (result?.status === 'blocked') return a.blockedTitle;
    return t.headlineNoData;
}

function renderProgress() {
    const { done, total } = state.progress;
    $('heroNote').replaceChildren(el('p', { class: 'progress', '--done': (done / total).toFixed(3) }, ANALYSIS_TEXT[state.language].loading(done, total)));
}

function analyze() {
    const input = {
        positions: state.positions.filter(p => !state.excluded.has(p.symbol)),
        series: state.data.series,
        base: state.base,
        benchmark: source().benchmark,
        riskFree: state.riskFree
    };
    const whole = analyzePortfolio(input);
    const result = whole.status === 'ok' && state.period !== null ? analyzePortfolio({ ...input, periodWeeks: state.period }) : whole;
    return { result, availableWeeks: whole.availableWeeks, input: { ...input, periodWeeks: state.period } };
}

function render() {
    const t = TEXT[state.language];
    const a = ANALYSIS_TEXT[state.language];
    const f = createFormat(state.language);
    renderFrame(t, a, f);
    document.documentElement.classList.remove('following');

    const series = state.data?.series ?? [];
    const expected = state.mode === 'demo' ? demo.asOf : latestCompleteWeek(new Date());
    const reports = series.map(s => assessSeries(s, expected));
    const { result, availableWeeks, input } = state.data ? analyze() : { result: null };
    const ready = result?.status === 'ok';
    latest = ready ? { result, input, reports, rules: review(result, reports) } : null;
    if (!ready || !result.holdings.some(h => h.symbol === state.selected)) state.selected = null;

    // Les sections doivent être visibles avant le tracé : les graphiques lisent leur largeur.
    document.querySelectorAll('[data-result]').forEach(node => { node.hidden = !ready; });
    $('toolbar').hidden = !state.data;
    $('quality').hidden = reports.length === 0;
    document.querySelectorAll('#chapters a').forEach(link => { link.hidden = $(link.hash.slice(1)).hidden; });

    renderErrors(t, a);
    $('heroNote').replaceChildren();
    renderHero({ headline: $('headline'), note: $('heroNote'), print: $('fingerprint'), key: $('printKey') },
        { result, statement: statement(t, a, result), period: state.period, width: $('print').clientWidth, loading: state.loading, a, f });
    if (state.data) renderControls(availableWeeks, a, f);
    if (result?.status === 'blocked') renderBlocked($('heroNote'), result, a, f, { exclude });
    if (state.excluded.size > 0 && state.data) renderPartial(a);
    if (ready) renderResults(result, expected, a, f);
    renderIndex(result, reports, a, f);
    if (reports.length > 0) renderData(series, reports, expected, t, f);

    renderRibbon($('ribbon'), ready ? result.holdings : [], f, a);
    const weights = new Map(ready ? result.holdings.map(h => [h.symbol, h.weight]) : []);
    renderPositions($('positions'), state.positions, series, weights, t, a, f, { onRemove: remove, onShares: changeShares });
    activate(state.selected);
}

function renderFrame(t, a, f) {
    document.documentElement.lang = state.language === 'fr' ? 'fr-CA' : 'en-CA';
    document.documentElement.dataset.source = state.mode;
    document.querySelectorAll('[data-t]').forEach(node => { node.textContent = t[node.dataset.t]; });
    const pick = path => path.split('.').reduce((object, key) => object[key], a);
    document.querySelectorAll('[data-a]').forEach(node => { node.textContent = pick(node.dataset.a); });
    document.querySelectorAll('[data-d]').forEach(node => { node.textContent = DECISION_TEXT[state.language][node.dataset.d]; });
    document.querySelectorAll('[data-t-label]').forEach(node => node.setAttribute('aria-label', t[node.dataset.tLabel]));
    document.querySelectorAll('[data-a-label]').forEach(node => node.setAttribute('aria-label', pick(node.dataset.aLabel)));
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
    $('language').textContent = t.otherLanguage;
    $('language').setAttribute('aria-label', t.otherLanguageLabel);
    $('notice').textContent = state.mode === 'demo' ? t.noticeDemo : t.noticeLive;
    $('baseCurrency').value = state.base;
    $('assumeNow').textContent = a.assumeNow(state.base, state.riskFree === null ? null : f.rate(state.riskFree));

    const hasKey = Boolean(keys.get());
    $('keyPanel').hidden = state.mode === 'demo' || hasKey;
    $('liveTools').hidden = state.mode === 'demo' || !hasKey;
    $('rememberedNote').hidden = !keys.isRemembered();
    $('keyWarning').hidden = !$('keyRemember').checked;
    if (!$('keyPanel').hidden) renderConnect(a);
    $('quota').replaceChildren(...Array.from({ length: API.dailyLimit }, (_, i) => el('i', { class: i < live.requestsToday() ? 'spent' : null })));
    $('usage').textContent = t.usage(live.requestsToday(), API.dailyLimit);
    $('symbols').replaceChildren(...(state.mode === 'demo' ? demo.symbols : []).map(s => el('option', { value: s })));
    $('formMessage').textContent = state.message ? state.message(t, a) : '';
    $('undo').hidden = !state.removed;
}

function renderConnect(a) {
    const c = a.connect;
    const sent = live.requestsToday();
    $('connectSteps').replaceChildren(...c.steps.map(([name, text], i) => el('li', {}, i === 0 ? el('a', { href: 'https://www.alphavantage.co/support/#api-key', target: '_blank', rel: 'noopener' }, name) : el('strong', {}, name), el('span', {}, text))));
    $('keyRejected').hidden = !state.keyRejected;
    $('keyInput').setAttribute('aria-invalid', String(state.keyRejected));
    const shown = $('keyInput').type === 'text';
    $('keyShow').textContent = shown ? c.hide : c.show;
    $('keyShow').setAttribute('aria-pressed', String(shown));
    // Au plus : un titre, une requête, plus l'indice et le taux de change.
    $('keyBudget').textContent = `${state.positions.length ? c.budget(state.positions.length + 2, API.dailyLimit) : c.budgetEmpty(API.dailyLimit)}${sent ? ` ${c.used(sent)}` : ''}`;
}

// Chiffre clé de chaque section, dans la navigation.
function renderIndex(result, reports, a, f) {
    const ready = result?.status === 'ok';
    const values = {
        decision: ready ? String(latest.rules.filter(r => r.fired).length) : '',
        performance: ready ? f.change(result.portfolio.cumulative.value) : '',
        indicators: ready && result.portfolio.sharpe.value !== null ? f.ratio(result.portfolio.sharpe.value) : '',
        risk: ready && result.portfolio.volatility.value !== null ? f.percent(result.portfolio.volatility.value) : '',
        diversification: ready ? f.one(result.concentration.effectiveHoldings) : '',
        quality: reports.length ? `${reports.filter(r => r.status === 'ready').length}/${reports.length}` : '',
        portfolio: state.positions.length ? String(state.positions.length) : ''
    };
    for (const [id, value] of Object.entries(values)) $(`datum-${id}`).textContent = value;
}

function resetScenario() {
    state.scenario = { weights: null, symbols: '', shock: START_SHOCK };
}

function compare() {
    const { result, input } = latest;
    const symbols = result.holdings.map(h => h.symbol).join(' ');
    // Un titre ajouté ou retiré rend l'ancien scénario sans objet.
    if (state.scenario.symbols !== symbols) state.scenario = { ...state.scenario, weights: null, symbols, shock: result.holdings.some(h => h.symbol === state.scenario.shock.symbol) ? state.scenario.shock : { ...state.scenario.shock, symbol: null, own: 0 } };
    return compareWeights(input, result, state.scenario.weights ?? result.holdings.map(h => h.weight));
}

let later = 0;
function renderLab() {
    const a = ANALYSIS_TEXT[state.language];
    const f = createFormat(state.language);
    latest.comparison = compare();
    lab.render({ comparison: latest.comparison, shock: state.scenario.shock, mode: state.mode, a, f });
    if (state.selected) activate(state.selected);
    // Exports et aperçu suivent une fois le geste terminé.
    clearTimeout(later);
    later = setTimeout(renderOutputs, 200);
}

function changeWeights(weights) {
    if (!latest) return;
    const initial = latest.result.holdings.map(h => h.weight);
    state.scenario.weights = weights && !sameWeights(weights, initial) ? weights : null;
    renderLab();
}

function changeShock(change) {
    if (!latest) return;
    const next = { ...state.scenario.shock, ...change };
    state.scenario.shock = next.symbol ? next : { ...next, own: 0 };
    renderLab();
}

function reportNode() {
    const { result, rules, reports, comparison } = latest;
    const a = ANALYSIS_TEXT[state.language];
    return buildReport({
        result: { ...result, requested: state.period }, rules, reports, comparison, shock: state.scenario.shock, excluded: state.positions.map(p => p.symbol).filter(s => state.excluded.has(s)),
        mode: state.mode, language: state.language, today: today()
    }, { a, d: DECISION_TEXT[state.language], t: TEXT[state.language], f: createFormat(state.language) });
}

function today() {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

function renderOutputs() {
    clearTimeout(later);
    if (!latest?.comparison) return;
    const { result, comparison } = latest;
    const a = ANALYSIS_TEXT[state.language];
    const replays = comparison.status === 'ok' ? STRESS.windows.map(span => replay(comparison.initial, comparison.scenario, span)) : [];
    renderExports($('files'), { result, comparison, shock: state.scenario.shock, replays, mode: state.mode, language: state.language }, a, name => { $('fileDone').textContent = a.exports.done(name); });
    $('fileDone').textContent = '';
    $('sheet').replaceChildren(reportNode());
}

function renderErrors(t, a) {
    const errors = state.data?.errors ?? [];
    $('errors').hidden = errors.length === 0;
    $('errors').replaceChildren(...errors.map(e => el('li', {}, el('strong', {}, e.symbol), `${a.colon}${t.errors[e.code] ?? t.errors.UNEXPECTED}`)));
}

function renderControls(availableWeeks, a, f) {
    $('riskFreeHelp').textContent = state.riskFreeError ? a.riskFreeError : a.riskFreeHelp[state.mode];
    $('riskFreeHelp').classList.toggle('warning', state.riskFreeError);
    $('riskFree').setAttribute('aria-invalid', String(state.riskFreeError));
    $('selection').hidden = !state.selected;
    $('selection').textContent = state.selected ? a.selected(state.selected) : '';
    $('selection').setAttribute('aria-label', state.selected ? a.clearSelection(state.selected) : '');
    renderPeriods($('periods'), state.period, availableWeeks, a, weeks => {
        state.period = weeks;
        transition(() => {
            render();
            $('periods').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
        });
    });
}

function renderPartial(a) {
    const names = state.positions.map(p => p.symbol).filter(s => state.excluded.has(s)).join(', ');
    if (!names) return;
    $('heroNote').prepend(el('p', { class: 'note partial' }, a.partial(names), ' ', el('button', { type: 'button', class: 'link', onclick: () => { state.excluded.clear(); render(); } }, a.restore)));
}

function renderResults(result, expected, a, f) {
    renderDecision($('findings'), $('quietRules'), latest.rules, DECISION_TEXT[state.language], f, { benchmark: result.benchmark }, state.finding, code => { state.finding = code; });
    renderPerformanceNotes($('notes'), result, expected, a, f);
    renderPerformanceTable($('perfTable'), result, a, f);
    drawPerformance(result, a, f);
    renderLedger($('ledger'), result, a, f, (button, key) => explain($('tip'), button, key, a));
    renderRisk({ contrib: $('contribChart'), scatter: $('scatterChart'), scatterNote: $('scatterNote') }, result, a, f);
    renderDiversification({ ring: $('ringBox'), matrix: $('matrix'), note: $('matrixNote'), pair: $('pair') }, result, a, f);
    renderLab();
    renderOutputs();
}

function drawPerformance(result, a, f) {
    performanceChart($('perfChart'), result, {
        t: a, f, focus: state.selected, width: $('perfChart').clientWidth,
        onRead: reading => renderReadout($('readout'), $('spoken'), reading, result.benchmark, a, f)
    });
}

function renderData(series, reports, expected, t, f) {
    const common = commonPeriod(reports);
    const facts = [
        [t.source, t.sources[series[0].source]],
        [t.frequency, t.weekly],
        [t.lastWeek, f.date(expected)],
        [t.commonPeriod, common ? t.range(f.date(common.first), f.date(common.last), common.weeks) : t.noCommonPeriod]
    ];
    $('dataHeadline').textContent = t.headline(reports.filter(r => r.status === 'ready').length, reports.length + state.data.errors.length);
    $('facts').replaceChildren(...facts.map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value))));
    renderQuality($('qualityTable'), series, reports, t, f);
    $('methods').replaceChildren(...t.methods.map(([name, text]) => el('div', {}, el('dt', {}, name), el('dd', {}, text))));
}

function exclude(symbol) {
    state.excluded.add(symbol);
    render();
}

function select(symbol) {
    state.selected = state.selected === symbol ? null : symbol;
    render();
}

function remove(symbol) {
    const before = state.positions;
    savePositions(removePosition(state.positions, symbol));
    state.removed = before;
    state.message = (t, a) => a.removed(symbol);
    refresh();
    $('undo').focus({ preventScroll: true });
}

function changeShares(symbol, text) {
    const { positions, error } = updateShares(state.positions, symbol, text);
    state.removed = null;
    state.message = error ? t => t.formErrors[error] : (t, a) => a.updated(symbol);
    if (positions) savePositions(positions);
    render();
}

function changeRiskFree(event) {
    const text = event.target.value.trim().replace(',', '.');
    const rate = text === '' ? null : Number(text) / 100;
    state.riskFreeError = !validRiskFree(rate);
    state.riskFree = state.riskFreeError ? null : rate;
    if (!state.riskFreeError) local.set(rateKey(), rate);
    render();
}

function submitPosition(event) {
    event.preventDefault();
    state.removed = null;
    const { position, error } = parsePositionInput($('posSymbol').value, $('posShares').value, $('posPrice').value);
    const code = error ?? (state.mode === 'demo' && !demo.symbols.includes(position.symbol) ? 'UNKNOWN_DEMO' : null);
    if (code) {
        state.message = t => t.formErrors[code];
        render();
        return;
    }
    savePositions(addPosition(state.positions, position));
    state.message = t => t.added(position.symbol);
    event.target.reset();
    refresh();
}

function bindEvents() {
    document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => transition(() => setMode(b.dataset.mode))));
    $('positionForm').addEventListener('submit', submitPosition);
    $('baseCurrency').addEventListener('change', event => {
        state.base = event.target.value;
        local.set('sw2:base', state.base);
        readRiskFree();
        refresh();
    });
    $('language').addEventListener('click', () => {
        state.language = state.language === 'fr' ? 'en' : 'fr';
        local.set('sw2:language', state.language);
        transition(render);
    });
    $('theme').addEventListener('click', () => {
        const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        transition(() => { document.documentElement.dataset.theme = theme; });
        try { localStorage.setItem('sw2:theme', theme); } catch { /* choix non mémorisé */ }
    });
    $('keyForm').addEventListener('submit', event => {
        event.preventDefault();
        const key = $('keyInput').value.trim();
        if (!key) return;
        keys.save(key, $('keyRemember').checked);
        event.target.reset();
        $('keyInput').type = 'password';
        state.keyRejected = false;
        refresh();
    });
    $('undo').addEventListener('click', () => {
        savePositions(state.removed);
        state.removed = null;
        state.message = null;
        refresh();
        $('posSymbol').focus({ preventScroll: true });
    });
    $('selection').addEventListener('click', () => select(state.selected));
    document.addEventListener('click', event => {
        if (!$('assume').contains(event.target)) $('assume').open = false;
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if ($('assume').open) { $('assume').open = false; $('assume').querySelector('summary').focus(); } else if (state.selected) select(state.selected);
    });
    watchLinks(select, () => state.selected);
    watchChapters($('chapters'));
    let width = innerWidth;
    let waiting = 0;
    addEventListener('resize', () => {
        if (innerWidth === width || $('main').clientWidth === 0) return;
        width = innerWidth;
        cancelAnimationFrame(waiting);
        waiting = requestAnimationFrame(render);
    });
    for (const id of ['keyRemember', 'keySession']) $(id).addEventListener('change', render);
    $('keyShow').addEventListener('click', () => {
        $('keyInput').type = $('keyInput').type === 'password' ? 'text' : 'password';
        renderConnect(ANALYSIS_TEXT[state.language]);
    });
    $('printReport').addEventListener('click', () => print());
    // Le rapport remplace la page à l'impression, aussi avec Ctrl+P. Il est toujours en clair.
    let theme = null;
    addEventListener('beforeprint', () => {
        if (!latest) return;
        theme = document.documentElement.dataset.theme;
        document.documentElement.dataset.theme = 'light';
        $('printRoot').replaceChildren(reportNode());
        document.documentElement.classList.add('printing');
    });
    addEventListener('afterprint', () => {
        if (theme) document.documentElement.dataset.theme = theme;
        theme = null;
        $('printRoot').replaceChildren();
        document.documentElement.classList.remove('printing');
    });
    $('riskFree').addEventListener('change', changeRiskFree);
    $('forgetKey').addEventListener('click', () => {
        keys.clear();
        refresh();
    });
}

async function start() {
    try {
        const response = await fetch('data/demo.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        demo = createDemoSource(await response.json());
    } catch {
        const t = TEXT[state.language];
        $('headline').replaceChildren(el('span', { class: 'statement' }, t.startFailed));
        $('heroNote').replaceChildren(el('p', { role: 'alert' }, t.startHelp));
        return;
    }
    $('fingerprint').classList.add('arriving');
    $('fingerprint').addEventListener('animationend', () => $('fingerprint').classList.remove('arriving'), { once: true });
    lab = createLab({ onWeights: changeWeights, onShock: changeShock, onReset: () => { resetScenario(); renderLab(); } });
    bindEvents();
    setMode(state.mode);
}

start();
