// Espace insécable avant « ; : ! ? % » et à l'intérieur des guillemets : un signe seul ne passe pas à la ligne.
const fix = text => text.replace(/ ([;:!?%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

export function french(value) {
    if (typeof value === 'string') return fix(value);
    if (typeof value === 'function') return (...args) => french(value(...args));
    if (Array.isArray(value)) return value.map(french);
    if (value && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, french(v)]));
    return value;
}
