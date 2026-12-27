import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const ROOT = new URL('../', import.meta.url);
const SKIP = /^(\.git|node_modules|__pycache__)$/;

function files(folder = '') {
    return readdirSync(new URL(folder || './', ROOT), { withFileTypes: true }).flatMap(entry => {
        if (SKIP.test(entry.name)) return [];
        return entry.isDirectory() ? files(`${folder}${entry.name}/`) : [`${folder}${entry.name}`];
    });
}
const text = files().filter(name => /\.(js|html|css|md|json|py|txt|svg)$/.test(name)).map(name => [name, readFileSync(new URL(name, ROOT), 'utf8')]);

test('dépôt : aucune clé API écrite dans un fichier', () => {
    for (const [name, content] of text) {
        // Forme d'une clé Alpha Vantage : seize majuscules et chiffres mélangés.
        const found = content.match(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{16}\b/g) ?? [];
        assert.deepEqual(found, [], name);
        assert.ok(!/api_?key\s*[:=]\s*['"][A-Za-z0-9]{8,}['"]/i.test(content), name);
    }
});

test('dépôt : l’application ne charge rien ailleurs que chez Alpha Vantage', () => {
    const allowed = /^https:\/\/(www\.alphavantage\.co|sweetsm\.github\.io\/SmartWealth)|^http:\/\/www\.w3\.org\/2000\/svg/;
    for (const [name, content] of text.filter(([name]) => /^(index\.html|src\/|styles\/|assets\/.*svg)/.test(name))) {
        for (const url of content.match(/https?:\/\/[^\s'"`<>;)]+/g) ?? []) assert.match(url, allowed, name);
    }
});

test('dépôt : aucun chemin absolu, pour fonctionner sous /SmartWealth/', () => {
    const page = text.find(([name]) => name === 'index.html')[1];
    const paths = [...page.matchAll(/(?:href|src)="([^"#]+)"/g)].map(m => m[1]).filter(p => !p.startsWith('http'));
    assert.ok(paths.length > 10);
    const present = new Set(files());
    for (const path of paths) assert.ok(present.has(path), path);
});

test('dépôt : le code n’insère jamais de HTML brut', () => {
    for (const [name, content] of text.filter(([name]) => name.startsWith('src/'))) assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(/.test(content), name);
});
