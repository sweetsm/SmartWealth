import { french } from './french.js';

const plural = (n, one, many) => (Math.abs(n) >= 2 ? many : one);
const pluralEn = (n, one, many) => (Math.abs(n) === 1 ? one : many);

export const TEXT = {
    fr: french({
        skip: 'Aller au contenu', theme: 'Changer de thème', otherLanguage: 'EN', otherLanguageLabel: 'EN, English version',
        modeLabel: 'Source des données', modeDemo: 'Démonstration', modeLive: 'Données réelles',
        noticeDemo: 'Données simulées, sociétés fictives. Aucun chiffre affiché ne décrit un marché réel.',
        noticeLive: 'Données réelles d’Alpha Vantage, chargées avec votre clé. Elles restent dans votre navigateur.',
        loading: 'Chargement des séries…', startFailed: 'Les données de démonstration ne se chargent pas.', startHelp: 'Vérifiez votre connexion, puis rechargez la page. Si vous avez ouvert le fichier directement, lancez-le avec un serveur local.',
        headline: (ready, total) => ready === total
            ? `Les ${total} séries sont prêtes pour l’analyse.`
            : `${ready} ${plural(ready, 'série', 'séries')} sur ${total} ${plural(ready, 'est prête', 'sont prêtes')} pour l’analyse.`,
        headlineNoData: 'Aucune série disponible.', headlineKey: 'Une clé gratuite suffit pour analyser vos titres.',
        headlineEmpty: 'Ajoutez un titre pour commencer.',
        commonPeriod: 'Période commune', noCommonPeriod: 'Aucune', source: 'Source', lastWeek: 'Dernière semaine',
        frequency: 'Fréquence', weekly: 'Hebdomadaire, cours ajustés', range: (a, b, n) => `${a} au ${b} (${n} semaines)`,
        sources: { simulated: 'Simulation', alphavantage: 'Alpha Vantage' },
        qualityTitle: 'Qualité des données',
        qualityIntro: 'Chaque série est contrôlée avant tout calcul. Une anomalie est signalée, jamais corrigée en silence.',
        columns: ['Série', 'Devise', 'Couverture', 'Semaines', 'Dernière', 'État', 'Constats'],
        statuses: { ready: 'Prête', review: 'À examiner', insufficient: 'Insuffisante' },
        kinds: { benchmark: 'indice de référence', fx: 'taux de change', asset: '' },
        weeksOf: (n, total) => `${n} semaines sur ${total}`, until: d => `jusqu’au ${d}`,
        issues: {
            SHORT_HISTORY: r => `Historique court : ${r.weeks} semaines, minimum 52.`,
            MISSING_WEEKS: (r, d) => `${r.missing.length} ${plural(r.missing.length, 'semaine manquante', 'semaines manquantes')} (${r.missing.map(d).join(', ')}).`,
            LATE: r => `En retard de ${r.lateWeeks} ${plural(r.lateWeeks, 'semaine', 'semaines')}.`,
            OUTLIERS: (r, d, p) => `Variation inhabituelle : ${r.outliers.map(o => `${p(o.value)} le ${d(o.week)}`).join(', ')}.`,
            DROPPED_ROWS: r => `${r.dropped.invalid + r.dropped.duplicate} ${plural(r.dropped.invalid + r.dropped.duplicate, 'ligne écartée', 'lignes écartées')} à la lecture.`
        },
        action: (a, d) => `Fractionnement ou dividende exceptionnel le ${d(a.week)}, déjà neutralisé par le cours ajusté.`,
        expired: 'Cours conservés d’une semaine précédente : la mise à jour a échoué.',
        noIssue: 'Aucune anomalie détectée.',
        legendCovered: 'semaine disponible', legendGap: 'semaine manquante', legendOutlier: 'variation inhabituelle', legendAction: 'fractionnement',
        coverageLabel: r => `${r.weeks} semaines disponibles sur ${r.expected}`,
        methodTitle: 'Comment ces contrôles fonctionnent',
        methods: [
            ['Couverture', 'Semaines disponibles divisées par les semaines attendues entre la première et la dernière. Les semaines manquantes ne sont pas estimées.'],
            ['Fraîcheur', 'La dernière semaine terminée est comparée à celle de la série. La semaine en cours est toujours exclue, car son cours changera encore.'],
            ['Variation inhabituelle', 'Écart à la médiane supérieur à 15 % et à 6 écarts absolus médians. La valeur est conservée : une chute réelle ressemble parfois à une erreur.'],
            ['Fractionnement', 'Le cours brut change brusquement alors que le cours ajusté reste continu.'],
            ['État', 'Insuffisante sous 52 semaines, à examiner si au moins un contrôle réagit, prête sinon. Il n’y a pas de note globale, car elle cacherait la cause.']
        ],
        portfolioTitle: 'Portefeuille', baseCurrency: 'Devise d’analyse',
        positionColumns: ['Titre', 'Quantité', 'Prix d’achat moyen', 'Dernier cours', 'Valeur', ''],
        unknown: 'Non précisé', unavailable: 'Indisponible', remove: 'Retirer', removeLabel: s => `Retirer ${s}`, emptyPortfolio: 'Aucun titre pour le moment.',
        symbol: 'Symbole', shares: 'Quantité', buyPrice: 'Prix d’achat (facultatif)', add: 'Ajouter',
        added: s => `${s} est dans le portefeuille.`,
        formErrors: {
            INVALID_SYMBOL: 'Symbole invalide. Exemples : IBM, SHOP.TRT.',
            INVALID_SHARES: 'La quantité doit être un nombre supérieur à 0.',
            INVALID_PRICE: 'Le prix d’achat doit être un nombre supérieur à 0.',
            UNKNOWN_DEMO: 'Ce titre n’existe pas dans la démonstration. Choisissez-en un dans la liste.'
        },
        migrated: list => `Portefeuille de la version 1 importé.${list.length ? ` Prix d’achat à vérifier pour ${list.join(', ')} : il venait peut-être de l’ancienne démonstration.` : ''}`,
        
        keyLabel: 'Clé', keySave: 'Utiliser cette clé', keyForget: 'Oublier la clé',
        keyWarning: 'Attention : la clé sera enregistrée en clair dans ce navigateur, même après sa fermeture. Toute personne utilisant cette session, ou une extension du navigateur, pourrait la lire. À éviter sur un ordinateur partagé.',
        keyRemembered: 'Clé enregistrée en clair sur cet appareil.',
        usage: (n, max) => `${n} ${plural(n, 'requête envoyée', 'requêtes envoyées')} aujourd’hui depuis ce navigateur (limite gratuite : ${max}).`,
        errors: {
            RATE_LIMIT: 'limite de requêtes atteinte, réessayez demain', NETWORK: 'connexion impossible', UNKNOWN_SYMBOL: 'symbole introuvable',
            INVALID_KEY: 'clé refusée', MISSING_KEY: 'clé manquante', PREMIUM_ONLY: 'réservé aux abonnements payants', NO_DATA: 'aucun cours valide',
            UNSUPPORTED_MARKET: 'place boursière non prise en charge (États-Unis et Toronto seulement)', BAD_RESPONSE: 'réponse illisible', UNEXPECTED: 'erreur inattendue'
        },
        footer: 'Projet éducatif de Marwa Houmayed. Ce n’est pas un conseil financier.'
    }),
    en: {
        skip: 'Skip to content', theme: 'Change theme', otherLanguage: 'FR', otherLanguageLabel: 'FR, version française',
        modeLabel: 'Data source', modeDemo: 'Demo', modeLive: 'Live data',
        noticeDemo: 'Simulated data, fictional companies. No figure shown describes a real market.',
        noticeLive: 'Live data from Alpha Vantage, loaded with your key. It stays in your browser.',
        loading: 'Loading series…', startFailed: 'The demo data does not load.', startHelp: 'Check your connection, then reload the page. If you opened the file directly, run it with a local server.',
        headline: (ready, total) => ready === total
            ? `All ${total} series are ready for analysis.`
            : `${ready} of ${total} series ${pluralEn(ready, 'is', 'are')} ready for analysis.`,
        headlineNoData: 'No series available.', headlineKey: 'A free key is all you need to analyze your holdings.',
        headlineEmpty: 'Add a holding to get started.',
        commonPeriod: 'Common period', noCommonPeriod: 'None', source: 'Source', lastWeek: 'Latest week',
        frequency: 'Frequency', weekly: 'Weekly, adjusted prices', range: (a, b, n) => `${a} to ${b} (${n} weeks)`,
        sources: { simulated: 'Simulation', alphavantage: 'Alpha Vantage' },
        qualityTitle: 'Data quality',
        qualityIntro: 'Every series is checked before any calculation. Anomalies are reported, never silently corrected.',
        columns: ['Series', 'Currency', 'Coverage', 'Weeks', 'Latest', 'Status', 'Findings'],
        statuses: { ready: 'Ready', review: 'Needs review', insufficient: 'Insufficient' },
        kinds: { benchmark: 'benchmark', fx: 'exchange rate', asset: '' },
        weeksOf: (n, total) => `${n} of ${total} weeks`, until: d => `until ${d}`,
        issues: {
            SHORT_HISTORY: r => `Short history: ${r.weeks} weeks, minimum 52.`,
            MISSING_WEEKS: (r, d) => `${r.missing.length} missing ${pluralEn(r.missing.length, 'week', 'weeks')} (${r.missing.map(d).join(', ')}).`,
            LATE: r => `${r.lateWeeks} ${pluralEn(r.lateWeeks, 'week', 'weeks')} late.`,
            OUTLIERS: (r, d, p) => `Unusual change: ${r.outliers.map(o => `${p(o.value)} on ${d(o.week)}`).join(', ')}.`,
            DROPPED_ROWS: r => `${r.dropped.invalid + r.dropped.duplicate} ${pluralEn(r.dropped.invalid + r.dropped.duplicate, 'row', 'rows')} discarded on reading.`
        },
        action: (a, d) => `Split or special dividend on ${d(a.week)}, already neutralized by the adjusted price.`,
        expired: 'Prices kept from an earlier week: the update failed.',
        noIssue: 'No anomaly detected.',
        legendCovered: 'week available', legendGap: 'missing week', legendOutlier: 'unusual change', legendAction: 'split',
        coverageLabel: r => `${r.weeks} weeks available out of ${r.expected}`,
        methodTitle: 'How these checks work',
        methods: [
            ['Coverage', 'Weeks available divided by weeks expected between the first and the last. Missing weeks are not estimated.'],
            ['Freshness', 'The last completed week is compared with the latest week in the series. The current week is always excluded, because its price will still change.'],
            ['Unusual change', 'Distance to the median above 15% and above 6 median absolute deviations. The value is kept: a real fall can look like an error.'],
            ['Split', 'The raw price jumps while the adjusted price stays continuous.'],
            ['Status', 'Insufficient below 52 weeks, needs review if at least one check reacts, ready otherwise. There is no overall score, because it would hide the cause.']
        ],
        portfolioTitle: 'Portfolio', baseCurrency: 'Analysis currency',
        positionColumns: ['Holding', 'Quantity', 'Average buy price', 'Latest price', 'Value', ''],
        unknown: 'Not provided', unavailable: 'Unavailable', remove: 'Remove', removeLabel: s => `Remove ${s}`, emptyPortfolio: 'No holdings yet.',
        symbol: 'Symbol', shares: 'Quantity', buyPrice: 'Buy price (optional)', add: 'Add',
        added: s => `${s} is in the portfolio.`,
        formErrors: {
            INVALID_SYMBOL: 'Invalid symbol. Examples: IBM, SHOP.TRT.',
            INVALID_SHARES: 'Quantity must be a number above 0.',
            INVALID_PRICE: 'Buy price must be a number above 0.',
            UNKNOWN_DEMO: 'This holding is not in the demo. Choose one from the list.'
        },
        migrated: list => `Version 1 portfolio imported.${list.length ? ` Check the buy price of ${list.join(', ')}: it may come from the old demo.` : ''}`,
        
        keyLabel: 'Key', keySave: 'Use this key', keyForget: 'Forget the key',
        keyWarning: 'Warning: the key will be stored unencrypted in this browser, even after it is closed. Anyone using this session, or a browser extension, could read it. Avoid this on a shared computer.',
        keyRemembered: 'Key stored unencrypted on this device.',
        usage: (n, max) => `${n} ${pluralEn(n, 'request', 'requests')} sent today from this browser (free limit: ${max}).`,
        errors: {
            RATE_LIMIT: 'request limit reached, try again tomorrow', NETWORK: 'connection failed', UNKNOWN_SYMBOL: 'symbol not found',
            INVALID_KEY: 'key rejected', MISSING_KEY: 'missing key', PREMIUM_ONLY: 'paid plans only', NO_DATA: 'no valid price',
            UNSUPPORTED_MARKET: 'exchange not supported (United States and Toronto only)', BAD_RESPONSE: 'unreadable response', UNEXPECTED: 'unexpected error'
        },
        footer: 'Educational project by Marwa Houmayed. Not financial advice.'
    }
};
