export class DataError extends Error {
    constructor(code, symbol = null) {
        super(symbol ? `${code} (${symbol})` : code);
        this.name = 'DataError';
        this.code = code;
        this.symbol = symbol;
    }
}

// Alpha Vantage répond 200 même en cas d'erreur. Le texte reçu peut contenir la clé :
// on n'en garde qu'un code, jamais le message.
export function errorCodeFromResponse(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return 'BAD_RESPONSE';
    if (body['Error Message']) {
        return /apikey/i.test(body['Error Message']) ? 'INVALID_KEY' : 'UNKNOWN_SYMBOL';
    }
    const notice = body.Information || body.Note;
    if (!notice) return null;
    if (/this is a premium/i.test(notice)) return 'PREMIUM_ONLY';
    if (/demo.{0,20}api key/i.test(notice)) return 'INVALID_KEY';
    return 'RATE_LIMIT';
}
