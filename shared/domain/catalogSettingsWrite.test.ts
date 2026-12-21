import type { PleatType, ProductVariant } from './catalog';
import {
  archiveContractClauseAt,
  archivePleatTypeAt,
  archiveProductVariantAt,
  createContractClause,
  createPleatType,
  createProductVariant,
  editContractClause,
  editPleatType,
  editProductVariant,
  nextFabricAllowance,
  nextQuantityRule,
  writePliseKindPrice,
} from './catalogSettingsWrite';
import type { ContractClause } from './contractClause';

const AT = '2026-12-21T10:00:00.000Z';

function pleat(id: string, sortIndex: number, name: string, archivedAt: string | null = null): PleatType {
  return { id, sortIndex, name, ratio: 2, archivedAt };
}

function variant(id: string, sortIndex: number, name: string, extra: Partial<ProductVariant> = {}): ProductVariant {
  return { id, productType: 'jaluzi', sortIndex, name, unit: 'm2', unitPrice: null, optionKey: null, archivedAt: null, ...extra };
}

function clause(id: string, sortIndex: number, text: string): ContractClause {
  return { id, sortIndex, text, archivedAt: null };
}

describe('pile türü', () => {
  it('sıra en büyük mevcut + 1 (arşivliler dahil, boşluk doldurulmaz)', () => {
    const existing = [pleat('a', 0, 'A'), pleat('b', 5, 'B', AT)];
    const result = createPleatType('Yeni', '2,5', existing, 'n');
    expect(result).toMatchObject({ ok: true, pleat: { id: 'n', sortIndex: 6, name: 'Yeni', ratio: 2.5, archivedAt: null } });
  });

  it('ilk kayıt sıra 0', () => {
    expect(createPleatType('A', '2', [], 'n')).toMatchObject({ ok: true, pleat: { sortIndex: 0 } });
  });

  it('boş ad, geçersiz katsayı ve mükerrer ad reddedilir (doğrulayıcı metniyle)', () => {
    const existing = [pleat('a', 0, 'Kırışık')];
    expect(createPleatType(' ', '2', existing, 'n')).toEqual({ ok: false, reason: 'invalid', error: 'Pile adı boş olamaz.' });
    expect(createPleatType('X', '0', existing, 'n')).toMatchObject({ ok: false, error: 'Katsayı sıfırdan büyük olmalı.' });
    expect(createPleatType('X', 'abc', existing, 'n')).toMatchObject({ ok: false });
    expect(createPleatType('KIRIŞIK', '2', existing, 'n')).toMatchObject({ ok: false, error: 'Bu adla bir pile türü zaten var.' });
  });

  it('arşivlinin adı yeniden kullanılabilir', () => {
    expect(createPleatType('Eski', '2', [pleat('a', 0, 'Eski', AT)], 'n')).toMatchObject({ ok: true });
  });

  it('düzenleme kendi adıyla çakışmaz, sırayı korur', () => {
    const existing = [pleat('a', 3, 'Kırışık')];
    const result = editPleatType(existing[0], 'Kırışık', '3', existing);
    expect(result).toMatchObject({ ok: true, pleat: { id: 'a', sortIndex: 3, ratio: 3 } });
  });

  it('düzenleme başka kaydın adıyla çakışırsa reddedilir', () => {
    const existing = [pleat('a', 0, 'A'), pleat('b', 1, 'B')];
    expect(editPleatType(existing[1], 'A', '2', existing)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('arşiv idempotent: ikinci kez damga değişmez', () => {
    const first = archivePleatTypeAt(pleat('a', 0, 'A'), AT);
    expect(first.archivedAt).toBe(AT);
    expect(archivePleatTypeAt(first, '2027-01-01T00:00:00.000Z')).toBe(first);
  });
});

describe('ürün türü', () => {
  it('oluşturma: sıra en büyük + 1, boş tutar null, birim korunur', () => {
    const existing = [variant('a', 2, 'A'), variant('b', 7, 'B', { archivedAt: AT })];
    const result = createProductVariant('jaluzi', ' Ahşap ', '', 'mt', existing, 'n');
    expect(result).toMatchObject({ ok: true, variant: { id: 'n', sortIndex: 8, name: 'Ahşap', unit: 'mt', unitPrice: null, optionKey: null } });
  });

  it('virgüllü Türkçe tutar parseMoney ile okunur', () => {
    expect(createProductVariant('jaluzi', 'A', '1.250,5', 'm2', [], 'n')).toMatchObject({ ok: true, variant: { unitPrice: 1250.5 } });
  });

  it('boş ad, geçersiz tutar, mükerrer ad reddedilir', () => {
    const existing = [variant('a', 0, 'Alüminyum')];
    expect(createProductVariant('jaluzi', '', '', 'm2', existing, 'n')).toEqual({ ok: false, reason: 'invalid', error: 'Tür adı boş olamaz.' });
    expect(createProductVariant('jaluzi', 'X', '12.5', 'm2', existing, 'n')).toMatchObject({ ok: false });
    expect(createProductVariant('jaluzi', 'ALÜMİNYUM', '', 'm2', existing, 'n')).toMatchObject({ ok: false, error: 'Bu adla bir tür zaten var.' });
  });

  it('düzenleme: değişiklik yoksa aynı referans döner', () => {
    const v = variant('a', 0, 'A', { unitPrice: 10 });
    const same = editProductVariant(v, 'A', '10', undefined, [v]);
    expect(same).toMatchObject({ ok: true });
    expect(same.ok && same.variant).toBe(v);
  });

  it('düzenleme: ad, birim ve tutar değişir, sıra ve tip korunur; tutar boşaltılınca null', () => {
    const v = variant('a', 4, 'A', { unitPrice: 10 });
    const result = editProductVariant(v, 'B', '', 'mt', [v]);
    expect(result).toMatchObject({ ok: true, variant: { name: 'B', unit: 'mt', unitPrice: null, sortIndex: 4, productType: 'jaluzi' } });
  });

  it('arşiv idempotent', () => {
    const first = archiveProductVariantAt(variant('a', 0, 'A'), AT);
    expect(archiveProductVariantAt(first, '2027-01-01T00:00:00.000Z')).toBe(first);
  });
});

describe('plise tür fiyatı', () => {
  it('satır yokken birim m² ve tutar boşsa oluşturmaz', () => {
    expect(writePliseKindPrice('screwed', '', 'm2', [], 'n')).toEqual({ ok: true, change: 'none' });
  });

  it('satır yokken tutar girilince oluşturur (optionKey = tür, ad = etiket)', () => {
    const result = writePliseKindPrice('screwed', '50', 'm2', [variant('x', 3, 'Z')], 'n');
    expect(result).toMatchObject({ ok: true, change: 'create', previous: null, variant: { id: 'n', productType: 'plise', optionKey: 'screwed', sortIndex: 4, unitPrice: 50, unit: 'm2' } });
  });

  it('satır yokken yalnız birim değişirse (boş + mt) oluşturur', () => {
    expect(writePliseKindPrice('screwed', '', 'mt', [], 'n')).toMatchObject({ ok: true, change: 'create', variant: { unit: 'mt', unitPrice: null } });
  });

  it('mevcut satır güncellenir; aynı değer no-op', () => {
    const row = variant('p', 0, 'Standart', { productType: 'plise', optionKey: 'screwed', unitPrice: 50 });
    const updated = writePliseKindPrice('screwed', '60', 'm2', [row], 'n');
    expect(updated).toMatchObject({ ok: true, change: 'update', previous: row, variant: { id: 'p', unitPrice: 60 } });
    expect(writePliseKindPrice('screwed', '50', 'm2', [row], 'n')).toEqual({ ok: true, change: 'none' });
  });

  it('ayrıştırılamayan tutar reddedilir', () => {
    expect(writePliseKindPrice('screwed', 'abc', 'm2', [], 'n')).toMatchObject({ ok: false, reason: 'invalid' });
  });
});

describe('sözleşme maddesi', () => {
  it('sona eklenir, metin kırpılır', () => {
    const existing = [clause('a', 0, 'A'), { ...clause('b', 4, 'B'), archivedAt: AT }];
    expect(createContractClause('  Yeni  ', existing, 'n')).toMatchObject({ ok: true, clause: { id: 'n', sortIndex: 5, text: 'Yeni' } });
  });

  it('boş metin saklanmaz', () => {
    expect(createContractClause('  \n ', [], 'n')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(editContractClause(clause('a', 0, 'A'), ' ')).toMatchObject({ ok: false });
  });

  it('düzenleme metni değiştirir, sırayı korur', () => {
    expect(editContractClause(clause('a', 2, 'A'), ' B ')).toMatchObject({ ok: true, clause: { text: 'B', sortIndex: 2 } });
  });

  it('arşiv idempotent', () => {
    const first = archiveContractClauseAt(clause('a', 0, 'A'), AT);
    expect(archiveContractClauseAt(first, '2027-01-01T00:00:00.000Z')).toBe(first);
  });
});

describe('sayı ayarları', () => {
  it('kumaş payı: 0 kabul, null kabul, negatif ve sonsuz red', () => {
    expect(nextFabricAllowance(20, 0)).toEqual({ ok: true, value: 0, changed: true });
    expect(nextFabricAllowance(20, null)).toEqual({ ok: true, value: null, changed: true });
    expect(nextFabricAllowance(20, -1)).toEqual({ ok: false, reason: 'invalid' });
    expect(nextFabricAllowance(20, Infinity)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('kural: 0 ve negatif red, null kabul', () => {
    expect(nextQuantityRule(1, 0)).toEqual({ ok: false, reason: 'invalid' });
    expect(nextQuantityRule(1, -2)).toEqual({ ok: false, reason: 'invalid' });
    expect(nextQuantityRule(1, NaN)).toEqual({ ok: false, reason: 'invalid' });
    expect(nextQuantityRule(1, null)).toEqual({ ok: true, value: null, changed: true });
    expect(nextQuantityRule(1, 0.1)).toEqual({ ok: true, value: 0.1, changed: true });
  });

  it('aynı değer no-op (changed false)', () => {
    expect(nextFabricAllowance(20, 20)).toEqual({ ok: true, value: 20, changed: false });
    expect(nextQuantityRule(null, null)).toEqual({ ok: true, value: null, changed: false });
  });
});
