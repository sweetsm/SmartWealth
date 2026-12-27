// Le stockage peut être bloqué ou plein : l'appli continue alors sans mémoriser.
export function safeStorage(storage) {
    return {
        get(key, fallback = null) {
            try {
                return JSON.parse(storage.getItem(key)) ?? fallback;
            } catch {
                return fallback;
            }
        },
        set(key, value) {
            try {
                storage.setItem(key, JSON.stringify(value));
                return true;
            } catch {
                return false;
            }
        },
        remove(key) {
            try {
                storage.removeItem(key);
            } catch { /* rien à faire */ }
        }
    };
}

// La clé reste dans l'onglet, sauf si la personne demande de la mémoriser.
export function createKeyStore(session, local) {
    const NAME = 'sw2:key';
    return {
        get: () => session.get(NAME) ?? local.get(NAME),
        isRemembered: () => local.get(NAME) !== null,
        save(key, remember) {
            this.clear();
            (remember ? local : session).set(NAME, key);
        },
        clear() {
            session.remove(NAME);
            local.remove(NAME);
        }
    };
}
