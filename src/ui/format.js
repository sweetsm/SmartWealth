const LOCALES = { fr: 'fr-CA', en: 'en-CA' };

export function createFormat(language) {
    const locale = LOCALES[language];
    const number = options => {
        const inner = new Intl.NumberFormat(locale, options);
        return { format: value => inner.format(value).replace('-', '\u2212') };
    };
    return {
        date: iso => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)).replaceAll(' ', '\u00a0'),
        money: (value, currency) => number({ style: 'currency', currency, currencyDisplay: 'code' }).format(value),
        input: value => new Intl.NumberFormat(locale, { maximumFractionDigits: 4, useGrouping: false }).format(value),
        month: iso => new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)),
        rate: value => number({ style: 'percent', maximumFractionDigits: 2 }).format(value),
        whole: value => number({ maximumFractionDigits: 0 }).format(value),
        wholePercent: value => number({ style: 'percent', maximumFractionDigits: 1 }).format(value),
        one: value => number({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value),
        quantity: value => number({ maximumFractionDigits: 4 }).format(value),
        percent: value => number({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value),
        ratio: value => number({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value),
        signed: value => number({ minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(value),
        points: (value, sign = true) => `${number({ minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: sign ? 'exceptZero' : 'never' }).format(value * 100)} points`,
        change: value => number({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(value)
    };
}
