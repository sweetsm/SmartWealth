import { french } from './french.js';

// Constats de la synthèse. Pour chaque règle : figure, constat, chiffres, lecture, limite, question à se poser, règle appliquée.
export const DECISION_TEXT = {
    fr: french({
        title: 'Synthèse décisionnelle', intro: 'Des règles fixes lisent vos résultats. Elles décrivent ; la décision reste la vôtre.',
        parts: { figures: 'Les chiffres', meaning: 'Ce que cela veut dire', limit: 'La limite', question: 'À vous demander', rule: 'La règle' },
        link: 'Voir la preuve', always: 'Affiché chaque fois que le calcul est possible.',
        quiet: n => `${n} ${n > 1 ? 'règles vérifiées' : 'règle vérifiée'} sans constat`,
        note: 'Aucun constat ne dit d’acheter ou de vendre. Les seuils sont des conventions du projet, pas des normes financières.',
        rules: {
            COMPARISON: (x, f, c) => ({
                figure: f.points(x.excess).replace(' points', ''), unit: 'points',
                claim: `Le portefeuille ${x.excess >= 0 ? 'devance' : 'suit derrière'} l’indice ${c.benchmark}`,
                figures: [['Écart de rendement cumulé', f.points(x.excess)], ...(x.verdict ? [['Écart entre les ratios de Sharpe', f.signed(x.sharpeGap)], ['Marge à 95 % de cet écart', `± ${f.ratio(x.margin)}`]] : [])],
                meaning: { inside: 'Une fois le risque pris en compte, l’écart est plus petit que sa marge d’erreur. Il peut venir du hasard.', edge: 'Une fois le risque pris en compte, l’écart dépasse sa marge d’erreur, mais de justesse. Le signal est fragile.', clear: 'Une fois le risque pris en compte, l’écart dépasse nettement sa marge d’erreur sur cette période.' }[x.verdict] ?? 'Le risque pris ne peut pas être comparé : le ratio de Sharpe n’est pas disponible.',
                limit: 'Les poids sont ceux d’aujourd’hui. Des titres qui ont monté pèsent plus lourd, ce qui embellit le passé.',
                question: 'L’écart tient-il encore sur une autre période ?', rule: 'Test de Jobson-Korkie corrigé par Memmel, au seuil de 95 %.'
            }),
            RISK_DRIVER: (x, f) => ({
                figure: f.percent(x.share), claim: `${x.symbol} ${x.over >= 0 ? 'prend plus de risque que sa place' : 'prend sa place en risque'}`,
                figures: [['Part de la valeur', f.percent(x.weight)], ['Part du risque', f.percent(x.share)], ['Volatilité du titre', f.percent(x.volatility)]],
                meaning: 'Les mouvements du portefeuille dépendent de ce titre plus que son poids ne le laisse penser.',
                limit: 'La contribution repose sur les corrélations passées, qui changent souvent en période de crise.',
                question: 'Cette part du risque est-elle voulue, ou s’est-elle installée avec la hausse du cours ?',
                rule: `Part du risque supérieure au poids d’au moins ${f.points(x.threshold, false)}.`, state: `${x.symbol} : ${f.points(x.over)}`
            }),
            MARKET_LINK: (x, f) => ({
                figure: f.wholePercent(Math.round(x.explained * 100) / 100), claim: 'Le marché explique une grande part des mouvements',
                figures: [['Part expliquée (R²)', f.percent(x.explained)], ['Bêta', f.ratio(x.beta)]],
                meaning: `Quand l’indice bouge de 10 %, le portefeuille a bougé en moyenne de ${f.percent(Math.abs(x.beta) * 0.1)}. Choisir d’autres titres ne protège pas de cette part-là.`,
                limit: 'C’est une relation moyenne. Elle ne dit rien d’un titre qui chute seul.',
                question: 'Quelle baisse du marché pourriez-vous traverser sans vendre ?', rule: `R² de la régression sur l’indice d’au moins ${f.wholePercent(x.threshold)}.`, state: `R² : ${f.percent(x.explained)}`
            }),
            DECLINE_NOW: (x, f) => ({
                figure: f.change(x.depth), claim: 'Le portefeuille est sous son plus haut',
                figures: [['Recul actuel', f.change(x.depth)], ['Dernier plus haut', f.date(x.since)], ['Hausse nécessaire pour y revenir', f.change(1 / (1 + x.depth) - 1)]],
                meaning: 'Une perte demande une hausse plus grande pour être effacée.', limit: 'Le passé ne dit pas quand, ni si, ce niveau sera retrouvé.',
                question: 'La raison qui vous a fait choisir ces titres a-t-elle changé ?', rule: `Recul d’au moins ${f.wholePercent(x.threshold)} à la dernière semaine.`, state: `recul : ${f.change(x.depth)}`
            }),
            WORST_FALL: (x, f) => ({
                figure: f.change(x.value), claim: 'La pire chute à avoir en tête',
                figures: [['Du sommet au creux', `${f.date(x.peak)} au ${f.date(x.trough)}`], ['Effacée', x.recovery ? f.date(x.recovery) : 'pas encore'], ...(x.reference === null ? [] : [['Pire chute de l’indice', f.change(x.reference)]])],
                meaning: 'C’est ce qu’il aurait fallu supporter sans vendre pour obtenir le rendement affiché.', limit: 'Une chute plus forte reste possible. Les cours sont relevés en fin de semaine.',
                question: 'Auriez-vous gardé vos titres pendant cette période ?', rule: null
            }),
            VOLATILITY_SHIFT: (x, f) => ({
                figure: f.percent(x.recent), claim: x.ratio >= 1 ? 'Les variations récentes sont plus fortes que d’habitude' : 'Les variations récentes sont plus faibles que d’habitude',
                figures: [['26 dernières semaines', f.percent(x.recent)], ['Toute la période', f.percent(x.usual)], ['Rapport', f.ratio(x.ratio)]],
                meaning: x.ratio >= 1 ? 'La période actuelle est plus agitée que la moyenne affichée.' : 'La période actuelle est plus calme que la moyenne affichée. Le calme n’est pas une garantie.',
                limit: 'Vingt-six semaines suffisent à peine pour une mesure stable.', question: 'Votre jugement du risque repose-t-il sur une période calme ?',
                rule: `Volatilité récente ${f.ratio(x.threshold)} fois plus forte ou plus faible que sur la période.`, state: `rapport : ${f.ratio(x.ratio)}`
            }),
            SPREAD: (x, f) => ({
                figure: f.one(x.effective), claim: `${x.count} titres, qui comptent comme ${f.one(x.effective)}`,
                figures: [['Titres détenus', String(x.count)], ['Plus gros poids', f.percent(x.largest)], ...(x.closest ? [['Paire la plus liée', `${x.closest.a} et ${x.closest.b}, ${f.ratio(x.closest.value)}`]] : []), ...(x.ratio ? [['Ratio de diversification', f.ratio(x.ratio)]] : [])],
                meaning: x.effective / x.count > 0.8 ? 'Les poids sont assez équilibrés.' : 'Quelques titres dominent : les autres changent peu le résultat.', limit: 'Ce nombre mesure la taille des positions, pas leurs ressemblances.',
                question: 'Chaque titre a-t-il un rôle différent ?', rule: null
            }),
            CLOSE_PAIR: (x, f) => ({
                figure: f.ratio(x.value), claim: `${x.a} et ${x.b} évoluent presque ensemble`, figures: [['Corrélation', f.ratio(x.value)]],
                meaning: 'Détenir les deux réduit peu le risque.', limit: 'La corrélation ne mesure que les mouvements proportionnels, sur le passé.', question: 'Les deux titres jouent-ils le même rôle ?',
                rule: `Corrélation d’au moins ${f.ratio(x.threshold)}.`, state: `maximum : ${f.ratio(x.value)}`
            }),
            LARGE_POSITION: (x, f) => ({
                figure: f.percent(x.weight), claim: `${x.symbol} occupe une grande place`, figures: [['Part de la valeur', f.percent(x.weight)]],
                meaning: `Si ce titre perdait 30 %, le portefeuille perdrait ${f.percent(x.weight * 0.3)} de ce seul fait.`, limit: 'Le poids ne dit pas si le titre est risqué.', question: 'Avez-vous choisi cette taille ?',
                rule: `Un titre pèse au moins ${f.wholePercent(x.threshold)}.`, state: `maximum : ${f.percent(x.weight)}`
            }),
            CURRENCY: (x, f) => ({
                figure: f.percent(x.weight), claim: 'Une partie de la valeur dépend du change',
                figures: [[`Titres cotés hors ${x.base}`, f.percent(x.weight)], ['Devises', x.currencies.join(', ') || '·']],
                meaning: `Si ces devises perdaient 10 % face au ${x.base}, le portefeuille perdrait ${f.percent(x.weight * 0.1)}, à cours inchangés.`, limit: 'Une entreprise peut gagner sa vie dans une autre devise que celle de sa cotation.',
                question: 'Dans quelle devise dépenserez-vous cet argent ?', rule: `Au moins ${f.wholePercent(x.threshold)} de la valeur dans une autre devise.`, state: `part : ${f.percent(x.weight)}`
            }),
            DATA: (x) => ({
                figure: `${x.total - x.flagged.length}/${x.total}`, claim: x.flagged.length ? 'Certaines données sont à examiner' : 'Les données sont complètes',
                figures: [['Séries sans anomalie', `${x.total - x.flagged.length} sur ${x.total}`], ...(x.flagged.length ? [['À examiner', x.flagged.join(', ')]] : [])],
                meaning: x.flagged.length ? 'Les anomalies sont affichées et conservées dans les calculs.' : 'Aucun contrôle n’a réagi sur l’historique chargé.',
                limit: 'Les contrôles repèrent les trous et les sauts, pas une valeur fausse mais plausible.', question: 'L’anomalie touche-t-elle un titre important ?', rule: null
            })
        }
    }),
    en: {
        title: 'Decision summary', intro: 'Fixed rules read your results. They describe; the decision stays yours.',
        parts: { figures: 'The figures', meaning: 'What it means', limit: 'The limit', question: 'Ask yourself', rule: 'The rule' },
        link: 'See the evidence', always: 'Shown whenever it can be computed.',
        quiet: n => `${n} ${n > 1 ? 'rules' : 'rule'} checked with no finding`,
        note: 'No finding says to buy or sell. Thresholds are project conventions, not financial standards.',
        rules: {
            COMPARISON: (x, f, c) => ({
                figure: f.points(x.excess).replace(' points', ''), unit: 'points',
                claim: `The portfolio ${x.excess >= 0 ? 'is ahead of' : 'trails'} the ${c.benchmark} index`,
                figures: [['Cumulative return difference', f.points(x.excess)], ...(x.verdict ? [['Sharpe ratio difference', f.signed(x.sharpeGap)], ['95% margin of that difference', `± ${f.ratio(x.margin)}`]] : [])],
                meaning: { inside: 'Once risk is taken into account, the difference is smaller than its margin of error. It may be chance.', edge: 'Once risk is taken into account, the difference exceeds its margin of error, but only just. The signal is fragile.', clear: 'Once risk is taken into account, the difference clearly exceeds its margin of error over this period.' }[x.verdict] ?? 'Risk cannot be compared: the Sharpe ratio is not available.',
                limit: 'Weights are today’s. Holdings that rose now weigh more, which flatters the past.',
                question: 'Does the difference hold over another period?', rule: 'Jobson-Korkie test corrected by Memmel, at the 95% level.'
            }),
            RISK_DRIVER: (x, f) => ({
                figure: f.percent(x.share), claim: `${x.symbol} ${x.over >= 0 ? 'takes more risk than its share' : 'takes its share of risk'}`,
                figures: [['Share of value', f.percent(x.weight)], ['Share of risk', f.percent(x.share)], ['Volatility of the holding', f.percent(x.volatility)]],
                meaning: 'Portfolio moves depend on this holding more than its weight suggests.',
                limit: 'The contribution relies on past correlations, which often change in a crisis.',
                question: 'Is this share of risk intended, or did it build up as the price rose?',
                rule: `Share of risk above weight by at least ${f.points(x.threshold, false)}.`, state: `${x.symbol}: ${f.points(x.over)}`
            }),
            MARKET_LINK: (x, f) => ({
                figure: f.wholePercent(Math.round(x.explained * 100) / 100), claim: 'The market explains much of the movement',
                figures: [['Share explained (R²)', f.percent(x.explained)], ['Beta', f.ratio(x.beta)]],
                meaning: `When the index moved 10%, the portfolio moved ${f.percent(Math.abs(x.beta) * 0.1)} on average. Picking other holdings does not protect from that part.`,
                limit: 'This is an average relationship. It says nothing about one holding falling alone.',
                question: 'What market fall could you sit through without selling?', rule: `R² of the regression on the index of at least ${f.wholePercent(x.threshold)}.`, state: `R²: ${f.percent(x.explained)}`
            }),
            DECLINE_NOW: (x, f) => ({
                figure: f.change(x.depth), claim: 'The portfolio is below its high',
                figures: [['Current decline', f.change(x.depth)], ['Latest high', f.date(x.since)], ['Gain needed to return', f.change(1 / (1 + x.depth) - 1)]],
                meaning: 'A loss needs a larger gain to be recovered.', limit: 'The past does not say when, or whether, that level will return.',
                question: 'Has the reason you chose these holdings changed?', rule: `Decline of at least ${f.wholePercent(x.threshold)} in the latest week.`, state: `decline: ${f.change(x.depth)}`
            }),
            WORST_FALL: (x, f) => ({
                figure: f.change(x.value), claim: 'The worst fall to keep in mind',
                figures: [['From peak to low', `${f.date(x.peak)} to ${f.date(x.trough)}`], ['Recovered', x.recovery ? f.date(x.recovery) : 'not yet'], ...(x.reference === null ? [] : [['Worst fall of the index', f.change(x.reference)]])],
                meaning: 'This is what you would have had to sit through to earn the return shown.', limit: 'A deeper fall remains possible. Prices are read at week end.',
                question: 'Would you have kept your holdings through that period?', rule: null
            }),
            VOLATILITY_SHIFT: (x, f) => ({
                figure: f.percent(x.recent), claim: x.ratio >= 1 ? 'Recent moves are larger than usual' : 'Recent moves are smaller than usual',
                figures: [['Last 26 weeks', f.percent(x.recent)], ['Whole period', f.percent(x.usual)], ['Ratio', f.ratio(x.ratio)]],
                meaning: x.ratio >= 1 ? 'The current period is rougher than the average shown.' : 'The current period is calmer than the average shown. Calm is not a guarantee.',
                limit: 'Twenty-six weeks are barely enough for a stable measure.', question: 'Does your view of risk rest on a calm period?',
                rule: `Recent volatility ${f.ratio(x.threshold)} times higher or lower than over the period.`, state: `ratio: ${f.ratio(x.ratio)}`
            }),
            SPREAD: (x, f) => ({
                figure: f.one(x.effective), claim: `${x.count} holdings that count as ${f.one(x.effective)}`,
                figures: [['Holdings', String(x.count)], ['Largest weight', f.percent(x.largest)], ...(x.closest ? [['Most closely linked pair', `${x.closest.a} and ${x.closest.b}, ${f.ratio(x.closest.value)}`]] : []), ...(x.ratio ? [['Diversification ratio', f.ratio(x.ratio)]] : [])],
                meaning: x.effective / x.count > 0.8 ? 'Weights are fairly balanced.' : 'A few holdings dominate: the others barely change the result.', limit: 'This number measures position sizes, not how alike they are.',
                question: 'Does each holding play a different part?', rule: null
            }),
            CLOSE_PAIR: (x, f) => ({
                figure: f.ratio(x.value), claim: `${x.a} and ${x.b} move almost together`, figures: [['Correlation', f.ratio(x.value)]],
                meaning: 'Holding both reduces risk very little.', limit: 'Correlation only measures proportional moves, in the past.', question: 'Do the two holdings play the same part?',
                rule: `Correlation of at least ${f.ratio(x.threshold)}.`, state: `highest: ${f.ratio(x.value)}`
            }),
            LARGE_POSITION: (x, f) => ({
                figure: f.percent(x.weight), claim: `${x.symbol} takes a large place`, figures: [['Share of value', f.percent(x.weight)]],
                meaning: `If this holding lost 30%, the portfolio would lose ${f.percent(x.weight * 0.3)} from that alone.`, limit: 'Weight does not say whether the holding is risky.', question: 'Did you choose this size?',
                rule: `One holding weighs at least ${f.wholePercent(x.threshold)}.`, state: `highest: ${f.percent(x.weight)}`
            }),
            CURRENCY: (x, f) => ({
                figure: f.percent(x.weight), claim: 'Part of the value depends on exchange rates',
                figures: [[`Holdings quoted outside ${x.base}`, f.percent(x.weight)], ['Currencies', x.currencies.join(', ') || '·']],
                meaning: `If those currencies lost 10% against ${x.base}, the portfolio would lose ${f.percent(x.weight * 0.1)}, at unchanged prices.`, limit: 'A company may earn its income in a currency other than the one it is quoted in.',
                question: 'In which currency will you spend this money?', rule: `At least ${f.wholePercent(x.threshold)} of the value in another currency.`, state: `share: ${f.percent(x.weight)}`
            }),
            DATA: (x) => ({
                figure: `${x.total - x.flagged.length}/${x.total}`, claim: x.flagged.length ? 'Some data needs review' : 'The data is complete',
                figures: [['Series with no anomaly', `${x.total - x.flagged.length} of ${x.total}`], ...(x.flagged.length ? [['To review', x.flagged.join(', ')]] : [])],
                meaning: x.flagged.length ? 'Anomalies are shown and kept in the calculations.' : 'No check reacted on the loaded history.',
                limit: 'Checks find gaps and jumps, not a wrong but plausible value.', question: 'Does the anomaly affect an important holding?', rule: null
            })
        }
    }
};

// Une règle écrite en toutes lettres, pour la page comme pour le rapport.
export function tell(observation, text, f, context) {
    return text.rules[observation.code]({ ...observation.facts, threshold: observation.threshold }, f, context);
}
