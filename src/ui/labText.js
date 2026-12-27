// Textes de l'atelier de scénarios, de l'export, du rapport et de la connexion.
export const LAB_TEXT = {
    fr: {
        colon: ' : ', semicolon: ' ; ',
        lab: {
            title: 'Atelier de scénarios',
            intro: 'Et si les poids étaient différents ? Et si le marché chutait ? Tirez, comparez, recommencez : vos positions ne changent jamais.',
            untouched: 'Vos positions réelles ne sont pas modifiées.', changed: n => `Scénario : ${n} de la valeur déplacée. Vos positions réelles ne sont pas modifiées.`,
            reset: 'Tout réinitialiser', equal: 'Poids égaux', resetWeights: 'Poids initiaux',
            initial: 'Initial', scenario: 'Scénario', weightsTitle: 'Déplacez les frontières',
            weightsHint: 'Tirez une poignée de l’empreinte « Scénario » pour faire passer du poids d’un titre à son voisin. Ou écrivez un poids : les autres s’ajustent en gardant leurs proportions.',
            handle: (a, b) => `Frontière entre ${a} et ${b}`, handleValue: (a, wa, b, wb) => `${a} ${wa}, ${b} ${wb}`, weightOf: s => `Poids de ${s} dans le scénario, en pourcentage`,
            printLabel: (which, list) => `Empreinte, ${which}. ${list}`, sameScale: 'Les deux empreintes partagent la même échelle : leurs surfaces se comparent.',
            weaveLabel: 'Du poids initial au poids du scénario', single: 'Il faut au moins deux titres pour déplacer du poids. Les chocs restent disponibles.',
            historyTag: 'Simulation historique', historyNote: 'Calculée sur des semaines réellement observées dans les données chargées, avec les mêmes règles que le reste de la page.',
            historyDemo: 'Calculée sur l’historique simulé de la démonstration, avec les mêmes règles que le reste de la page.',
            projectionTag: 'Projection sous hypothèse', projectionNote: 'Ce n’est pas une prévision. Elle répond à : « si ce choc arrivait d’un coup, et si les relations passées tenaient, que donnerait le portefeuille ? »',
            effectTitle: 'Ce que le scénario aurait changé', rowHead: ['Indicateur', 'Initial', 'Scénario', 'Écart'], largest: 'Plus gros poids',
            verdict: {
                same: 'Les poids sont identiques. Déplacez une frontière pour comparer.', none: 'Le ratio de Sharpe n’est pas disponible : la comparaison du rendement selon le risque est impossible.',
                inside: (v, m) => `Écart de Sharpe : ${v}, marge ± ${m}. Rien n’indique que l’un des deux portefeuilles a mieux rémunéré le risque.`,
                edge: (v, m) => `Écart de Sharpe : ${v}, marge ± ${m}. L’écart dépasse sa marge de justesse. Essayez une autre période avant d’en tirer quoi que ce soit.`,
                clear: (v, m) => `Écart de Sharpe : ${v}, marge ± ${m}. L’écart est net sur cette période, mais ces poids ont été choisis en connaissant déjà le passé.`
            },
            pathsLabel: 'Évolution du portefeuille initial et du scénario, base 100, puis recul depuis le plus haut. Flèches gauche et droite pour lire une semaine.',
            gapFill: 'La trame entre les deux courbes montre leur écart.',
            shockTitle: 'Frappez le marché', shockHint: 'Tirez le trait vertical, ou choisissez une chute. Les pentes sont les bêtas mesurés sur la période.',
            shockAxis: 'Choc sur l’indice', shockEffect: 'Effet sur le portefeuille', shockLabel: 'Choc sur l’indice', shockValue: (m, a, b) => `Indice ${m} : initial ${a}, scénario ${b}`,
            presets: 'Chocs types', ownTitle: 'Ajouter un choc sur un titre', none: 'aucun titre', ownLabel: 'Titre touché', ownAmount: 'Variation du titre (%)', fxAmount: base => `Variation des autres devises face au ${base} (%)`,
            fxNone: base => `Aucun titre coté hors ${base}.`, shockError: 'Valeur hors des limites : titre de −90 à 90 %, devises de −30 à 30 %.',
            result: 'Portefeuille', margin: v => `± ${v}`, marginNote: 'La marge ne couvre que l’incertitude du bêta. Un titre peut chuter seul, et les relations se resserrent souvent en crise.',
            effectsTitle: 'D’où viendrait la perte', effectsNote: 'Trait : initial. Bande : scénario.', effectsLabel: 'Effet du choc par titre, initial et scénario',
            replayTitle: 'Les pires moments, rejoués', replayNote: guide => `${guide === 'index' ? 'Les pires intervalles de l’indice' : 'Les pires intervalles du portefeuille initial'} sur la période, et ce que chaque portefeuille aurait fait aux mêmes dates.`,
            replaySpan: n => `${n} semaines`, replayDates: (a, b) => `${a} au ${b}`, replayNone: 'Période trop courte pour cette durée.', index: 'Indice',
            blocked: 'Le scénario ne peut pas être calculé.', assumptionsTitle: 'Hypothèses et limites de l’atelier',
            assumptions: [
                ['Poids', 'Le scénario garde les mêmes titres, la même période et le même rééquilibrage toutes les 13 semaines, sans frais ni impôts.'],
                ['Choc de marché', 'Effet d’un titre = bêta du titre × choc de l’indice. Le bêta vient de la période choisie. La perte d’un titre est limitée à 100 %.'],
                ['Choc sur un titre', 'Il s’ajoute au choc de marché et ne se propage pas aux autres titres.'],
                ['Choc de devise', 'Il s’applique aux titres cotés hors de la devise d’analyse, à cours local inchangé. Le bêta contient déjà une part de l’effet du change.'],
                ['Regard en arrière', 'Choisir des poids parce qu’ils ont bien marché dans le passé ne dit rien de leur avenir.']
            ]
        },
        nav: { decision: 'Décision', lab: 'Scénarios', export: 'Exporter' },
        exports: {
            title: 'Emporter l’analyse', intro: 'Tout est produit dans votre navigateur. Rien n’est envoyé.',
            reportTitle: 'Le rapport', reportText: 'Synthèse, indicateurs, constats, scénario, sources et limites, sur papier à lettres. Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».',
            print: 'Imprimer ou enregistrer en PDF', previewLabel: 'Aperçu de la première page du rapport',
            csvTitle: 'Les données, en CSV', csvText: 'Séparateur et décimales adaptés à Excel en français. Chaque ligne indique si les données sont simulées ou réelles. Les cours eux-mêmes ne sont pas exportés.',
            files: {
                indicators: ['Indicateurs', 'Portefeuille et indice, avec les marges d’erreur'], holdings: ['Titres', 'Poids, risque, bêta et corrélations'],
                weekly: ['Séries hebdomadaires', 'Base 100 et recul, avec le scénario s’il est modifié'], simulation: ['Simulation', 'Poids, effets historiques et chocs, séparés par nature']
            },
            rows: n => `${n} lignes`, download: name => `Télécharger ${name} en CSV`, done: name => `${name} téléchargé.`
        },
        csv: {
            indicator: 'indicateur', portfolio: 'portefeuille', reason: 'raison_si_absent', nature: 'nature_des_donnees', natures: { demo: 'simulées', live: 'réelles' },
            sharpeError: 'Erreur type du ratio de Sharpe', sharpeGap: 'Écart de Sharpe avec l’indice', sharpeGapError: 'Erreur type de l’écart de Sharpe', hhi: 'Indice HHI', first: 'Première semaine', last: 'Dernière semaine', observations: 'Rendements hebdomadaires', base: 'Devise', riskFree: 'Taux sans risque annuel',
            symbol: 'titre', currency: 'devise_de_cotation', value: 'valeur', weight: 'poids', riskShare: 'part_du_risque', volatility: 'volatilite_annualisee', annualized: 'rendement_annualise', beta: 'beta', correlation: 'correlation',
            week: 'semaine', portfolioIndex: 'portefeuille (base 100)', base100: 'base 100', decline: 'recul_depuis_le_plus_haut', scenarioIndex: 'scenario (base 100)', scenarioDecline: 'recul_scenario',
            kind: 'nature_du_resultat', item: 'element', initial: 'initial', scenario: 'scenario', difference: 'ecart',
            kinds: { weight: 'poids choisi', history: 'simulation historique', assumption: 'hypothèse de choc', projection: 'projection sous hypothèse' },
            replay: (n, a, b) => `Pire intervalle de ${n} semaines (${a} au ${b})`, shockMarket: 'Choc sur l’indice', shockOwn: s => `Choc sur un titre (${s})`, shockCurrency: 'Choc sur les autres devises', shockResult: 'Effet sur le portefeuille', shockMargin: 'Marge à 95 % due au bêta'
        },
        report: {
            title: 'Rapport d’analyse de portefeuille', nature: { demo: 'Données simulées. Sociétés fictives.', live: 'Données réelles. Source : Alpha Vantage.' },
            made: 'Produit le', period: 'Période', source: 'Source', sources: { demo: 'Simulation du projet', live: 'Alpha Vantage, cours hebdomadaires ajustés' },
            base: 'Devise', rate: 'Taux sans risque', noRate: 'non saisi', observations: 'Observations', weekly: n => `${n} rendements hebdomadaires`, excluded: 'Titres exclus',
            overview: 'Vue d’ensemble', performance: 'Performance', indicators: 'Indicateurs', holdings: 'Titres', findings: 'Constats', scenario: 'Scénario étudié', noScenario: 'Aucun scénario de poids n’a été défini. Le choc ci-dessous s’applique au portefeuille initial.',
            holdingHead: ['Titre', 'Poids', 'Part du risque', 'Volatilité', 'Rendement annualisé'], method: 'Hypothèses et limites', quality: 'Qualité des données',
            shock: (m, own, fx) => `Choc étudié : indice ${m}${own}${fx}.`, shockOwn: (s, v) => `, ${s} ${v}`, shockFx: v => `, autres devises ${v}`,
            methods: [
                'Résultats obtenus en rejouant les poids actuels sur le passé. Ce n’est pas le rendement réellement obtenu.',
                'Poids rééquilibrés toutes les 13 semaines, sans frais, impôts ni délais.',
                'Volatilité, ratio de Sharpe, bêta et corrélations calculés sur des rendements hebdomadaires. Les semaines manquantes ne sont pas estimées.',
                'Les projections supposent que les bêtas passés tiennent. Ce ne sont pas des prévisions.',
                'Document éducatif. Ce n’est pas un conseil financier.'
            ]
        },
        connect: {
            title: 'Branchez vos propres données', intro: 'Une clé gratuite d’Alpha Vantage suffit. Elle part de votre navigateur vers Alpha Vantage, et nulle part ailleurs.',
            steps: [['Demandez une clé gratuite', 'Le formulaire d’Alpha Vantage s’ouvre dans un nouvel onglet.'], ['Collez-la ici', 'Elle reste masquée, sauf si vous l’affichez.'], ['Lancez l’analyse', 'Les séries se chargent une à une, puis restent en mémoire pour la semaine.']],
            show: 'Afficher', hide: 'Masquer', keepTitle: 'Combien de temps la garder ?',
            session: ['Cette session', 'Effacée à la fermeture de l’onglet. Recommandé.'], remember: ['Sur cet appareil', 'Enregistrée en clair dans ce navigateur.'],
            budget: (n, max) => `Votre portefeuille demandera au plus ${n} requêtes sur les ${max} gratuites de la journée.`, used: n => `${n} déjà envoyées aujourd’hui.`,
            budgetEmpty: max => `L’offre gratuite permet ${max} requêtes par jour, soit une par titre, plus l’indice et le taux de change.`,
            rejected: 'Alpha Vantage a refusé cette clé. Vérifiez qu’elle est complète, sans espace.', quota: 'Requêtes du jour'
        },
        section: { gain: 'Ce qu’il rapporte', risk: 'Ce qu’il fait subir', build: 'Comment il est bâti' },
        ribbon: 'Répartition de la valeur'
    },
    en: {
        colon: ': ', semicolon: '; ',
        lab: {
            title: 'Scenario lab',
            intro: 'What if the weights were different? What if the market fell? Pull, compare, start again: your positions never change.',
            untouched: 'Your real positions are not changed.', changed: n => `Scenario: ${n} of the value moved. Your real positions are not changed.`,
            reset: 'Reset everything', equal: 'Equal weights', resetWeights: 'Initial weights',
            initial: 'Initial', scenario: 'Scenario', weightsTitle: 'Move the borders',
            weightsHint: 'Pull a handle on the “Scenario” fingerprint to pass weight from one holding to its neighbor. Or type a weight: the others adjust and keep their proportions.',
            handle: (a, b) => `Border between ${a} and ${b}`, handleValue: (a, wa, b, wb) => `${a} ${wa}, ${b} ${wb}`, weightOf: s => `Weight of ${s} in the scenario, in percent`,
            printLabel: (which, list) => `Fingerprint, ${which}. ${list}`, sameScale: 'Both fingerprints share one scale, so their areas can be compared.',
            weaveLabel: 'From initial weight to scenario weight', single: 'At least two holdings are needed to move weight. Shocks remain available.',
            historyTag: 'Historical simulation', historyNote: 'Computed on weeks actually observed in the loaded data, with the same rules as the rest of the page.',
            historyDemo: 'Computed on the demo’s simulated history, with the same rules as the rest of the page.',
            projectionTag: 'Conditional projection', projectionNote: 'This is not a forecast. It answers: “if this shock happened at once, and past relationships held, what would the portfolio do?”',
            effectTitle: 'What the scenario would have changed', rowHead: ['Indicator', 'Initial', 'Scenario', 'Difference'], largest: 'Largest weight',
            verdict: {
                same: 'The weights are identical. Move a border to compare.', none: 'The Sharpe ratio is not available: return cannot be compared for the risk taken.',
                inside: (v, m) => `Sharpe difference: ${v}, margin ± ${m}. Nothing shows that either portfolio was better paid for its risk.`,
                edge: (v, m) => `Sharpe difference: ${v}, margin ± ${m}. The difference only just exceeds its margin. Try another period before reading anything into it.`,
                clear: (v, m) => `Sharpe difference: ${v}, margin ± ${m}. The difference is clear over this period, but these weights were chosen already knowing the past.`
            },
            pathsLabel: 'Initial portfolio and scenario over time, starting at 100, then decline from the high. Left and right arrows read a week.',
            gapFill: 'The weave between the two curves shows their difference.',
            shockTitle: 'Hit the market', shockHint: 'Pull the vertical line, or choose a fall. The slopes are the betas measured over the period.',
            shockAxis: 'Shock to the index', shockEffect: 'Effect on the portfolio', shockLabel: 'Shock to the index', shockValue: (m, a, b) => `Index ${m}: initial ${a}, scenario ${b}`,
            presets: 'Typical shocks', ownTitle: 'Add a shock to one holding', none: 'no holding', ownLabel: 'Holding hit', ownAmount: 'Change of the holding (%)', fxAmount: base => `Change of other currencies against ${base} (%)`,
            fxNone: base => `No holding quoted outside ${base}.`, shockError: 'Value out of range: holding −90 to 90%, currencies −30 to 30%.',
            result: 'Portfolio', margin: v => `± ${v}`, marginNote: 'The margin only covers uncertainty about beta. A holding can fall alone, and relationships often tighten in a crisis.',
            effectsTitle: 'Where the loss would come from', effectsNote: 'Tick: initial. Band: scenario.', effectsLabel: 'Effect of the shock by holding, initial and scenario',
            replayTitle: 'The worst moments, replayed', replayNote: guide => `${guide === 'index' ? 'The worst intervals of the index' : 'The worst intervals of the initial portfolio'} over the period, and what each portfolio would have done on the same dates.`,
            replaySpan: n => `${n} weeks`, replayDates: (a, b) => `${a} to ${b}`, replayNone: 'Period too short for this length.', index: 'Index',
            blocked: 'The scenario cannot be computed.', assumptionsTitle: 'Assumptions and limits of the lab',
            assumptions: [
                ['Weights', 'The scenario keeps the same holdings, the same period and the same rebalancing every 13 weeks, before costs and taxes.'],
                ['Market shock', 'Effect on a holding = its beta × shock to the index. Beta comes from the chosen period. A holding cannot lose more than 100%.'],
                ['Holding shock', 'It adds to the market shock and does not spread to other holdings.'],
                ['Currency shock', 'It applies to holdings quoted outside the analysis currency, at unchanged local price. Beta already contains part of the currency effect.'],
                ['Hindsight', 'Choosing weights because they worked in the past says nothing about their future.']
            ]
        },
        nav: { decision: 'Decision', lab: 'Scenarios', export: 'Export' },
        exports: {
            title: 'Take the analysis with you', intro: 'Everything is produced in your browser. Nothing is sent.',
            reportTitle: 'The report', reportText: 'Summary, indicators, findings, scenario, sources and limits, on letter paper. In the print window, choose “Save as PDF”.',
            print: 'Print or save as PDF', previewLabel: 'Preview of the first page of the report',
            csvTitle: 'The data, as CSV', csvText: 'Standard separator and decimals. Every row says whether the data is simulated or real. Prices themselves are not exported.',
            files: {
                indicators: ['Indicators', 'Portfolio and index, with margins of error'], holdings: ['Holdings', 'Weights, risk, beta and correlations'],
                weekly: ['Weekly series', 'Base 100 and decline, with the scenario if changed'], simulation: ['Simulation', 'Weights, historical effects and shocks, separated by nature']
            },
            rows: n => `${n} rows`, download: name => `Download ${name} as CSV`, done: name => `${name} downloaded.`
        },
        csv: {
            indicator: 'indicator', portfolio: 'portfolio', reason: 'reason_if_missing', nature: 'data_nature', natures: { demo: 'simulated', live: 'real' },
            sharpeError: 'Standard error of the Sharpe ratio', sharpeGap: 'Sharpe difference with the index', sharpeGapError: 'Standard error of the Sharpe difference', hhi: 'HHI', first: 'First week', last: 'Last week', observations: 'Weekly returns', base: 'Currency', riskFree: 'Annual risk-free rate',
            symbol: 'holding', currency: 'quote_currency', value: 'value', weight: 'weight', riskShare: 'risk_share', volatility: 'annualized_volatility', annualized: 'annualized_return', beta: 'beta', correlation: 'correlation',
            week: 'week', portfolioIndex: 'portfolio (base 100)', base100: 'base 100', decline: 'decline_from_high', scenarioIndex: 'scenario (base 100)', scenarioDecline: 'scenario_decline',
            kind: 'result_nature', item: 'item', initial: 'initial', scenario: 'scenario', difference: 'difference',
            kinds: { weight: 'chosen weight', history: 'historical simulation', assumption: 'shock assumption', projection: 'conditional projection' },
            replay: (n, a, b) => `Worst ${n}-week interval (${a} to ${b})`, shockMarket: 'Shock to the index', shockOwn: s => `Shock to one holding (${s})`, shockCurrency: 'Shock to other currencies', shockResult: 'Effect on the portfolio', shockMargin: '95% margin from beta'
        },
        report: {
            title: 'Portfolio analysis report', nature: { demo: 'Simulated data. Fictional companies.', live: 'Real data. Source: Alpha Vantage.' },
            made: 'Produced on', period: 'Period', source: 'Source', sources: { demo: 'Project simulation', live: 'Alpha Vantage, adjusted weekly prices' },
            base: 'Currency', rate: 'Risk-free rate', noRate: 'not entered', observations: 'Observations', weekly: n => `${n} weekly returns`, excluded: 'Excluded holdings',
            overview: 'Overview', performance: 'Performance', indicators: 'Indicators', holdings: 'Holdings', findings: 'Findings', scenario: 'Scenario studied', noScenario: 'No weight scenario was defined. The shock below applies to the initial portfolio.',
            holdingHead: ['Holding', 'Weight', 'Risk share', 'Volatility', 'Annualized return'], method: 'Assumptions and limits', quality: 'Data quality',
            shock: (m, own, fx) => `Shock studied: index ${m}${own}${fx}.`, shockOwn: (s, v) => `, ${s} ${v}`, shockFx: v => `, other currencies ${v}`,
            methods: [
                'Results obtained by replaying current weights over the past. This is not the return actually earned.',
                'Weights rebalanced every 13 weeks, before costs, taxes and delays.',
                'Volatility, Sharpe ratio, beta and correlations computed on weekly returns. Missing weeks are not estimated.',
                'Projections assume that past betas hold. They are not forecasts.',
                'Educational document. Not financial advice.'
            ]
        },
        connect: {
            title: 'Plug in your own data', intro: 'A free Alpha Vantage key is enough. It goes from your browser to Alpha Vantage, and nowhere else.',
            steps: [['Ask for a free key', 'The Alpha Vantage form opens in a new tab.'], ['Paste it here', 'It stays masked unless you show it.'], ['Start the analysis', 'Series load one by one, then stay cached for the week.']],
            show: 'Show', hide: 'Hide', keepTitle: 'How long should it be kept?',
            session: ['This session', 'Erased when the tab closes. Recommended.'], remember: ['On this device', 'Stored unencrypted in this browser.'],
            budget: (n, max) => `Your portfolio will need at most ${n} of the ${max} free requests per day.`, used: n => `${n} already sent today.`,
            budgetEmpty: max => `The free plan allows ${max} requests a day: one per holding, plus the index and the exchange rate.`,
            rejected: 'Alpha Vantage rejected this key. Check that it is complete, with no space.', quota: 'Requests today'
        },
        section: { gain: 'What it returns', risk: 'What it puts you through', build: 'How it is built' },
        ribbon: 'Where the value sits'
    }
};
