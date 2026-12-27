import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPosition, migrateV1, normalizePositions, parsePositionInput, removePosition, updateShares } from '../src/portfolio/positions.js';

test('un rachat donne le prix moyen pondéré', () => {
    const [p] = addPosition([{ symbol: 'A', shares: 10, buyPrice: 100 }], { symbol: 'A', shares: 30, buyPrice: 120 });
    assert.deepEqual(p, { symbol: 'A', shares: 40, buyPrice: 115 });
});

test('un prix inconnu rend le coût total inconnu', () => {
    const [p] = addPosition([{ symbol: 'A', shares: 10, buyPrice: 100 }], { symbol: 'A', shares: 10, buyPrice: null });
    assert.equal(p.buyPrice, null);
});

test('la liste d’origine n’est jamais modifiée', () => {
    const before = Object.freeze([Object.freeze({ symbol: 'A', shares: 1, buyPrice: 1 })]);
    addPosition(before, { symbol: 'A', shares: 1, buyPrice: 3 });
    assert.equal(removePosition(before, 'A').length, 0);
    assert.equal(before.length, 1);
});

test('la saisie accepte la virgule, les espaces et les fractions', () => {
    assert.deepEqual(parsePositionInput(' shop.trt ', '2,5', '1 234,50').position, { symbol: 'SHOP.TRT', shares: 2.5, buyPrice: 1234.5 });
    assert.equal(parsePositionInput('IBM', '1', '').position.buyPrice, null);
});

test('la saisie refuse les valeurs invalides', () => {
    assert.equal(parsePositionInput('<b>', '1', '').error, 'INVALID_SYMBOL');
    assert.equal(parsePositionInput('IBM', '0', '').error, 'INVALID_SHARES');
    assert.equal(parsePositionInput('IBM', 'abc', '').error, 'INVALID_SHARES');
    assert.equal(parsePositionInput('IBM', '1', '-5').error, 'INVALID_PRICE');
});

test('la migration retire les prix venus de l’ancienne démo', () => {
    const { positions, suspicious } = migrateV1([{ symbol: 'AAPL', shares: 2, buyPrice: 230.1 }, { symbol: 'MSFT', shares: 1, buyPrice: 300 }]);
    assert.deepEqual(suspicious, ['AAPL']);
    assert.equal(positions[0].buyPrice, null);
    assert.equal(positions[1].buyPrice, 300);
});

test('les données sauvegardées abîmées sont écartées', () => {
    assert.deepEqual(normalizePositions('x'), []);
    assert.deepEqual(normalizePositions(['AAPL', { symbol: 'B', shares: -1, buyPrice: 2 }, null]), [{ symbol: 'AAPL', shares: 1, buyPrice: null }]);
});

test('modifier une quantité : virgule acceptée, valeur invalide refusée, autres titres intacts', () => {
    const before = [{ symbol: 'A', shares: 2, buyPrice: 10 }, { symbol: 'B', shares: 5, buyPrice: null }];
    assert.deepEqual(updateShares(before, 'A', '3,5').positions, [{ symbol: 'A', shares: 3.5, buyPrice: 10 }, before[1]]);
    for (const text of ['0', '-1', 'abc', '']) assert.equal(updateShares(before, 'A', text).error, 'INVALID_SHARES');
    assert.equal(before[0].shares, 2);
});
