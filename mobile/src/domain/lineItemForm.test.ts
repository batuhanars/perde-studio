import { applyCatalogPick, catalogCardPriceText, leaveCatalogSummary, lineItemFormMode, type LineItemFormState } from './lineItemForm';
import { buildOrderItemInput } from './orderSummary';
import type { Fabric } from './catalog';

const fabric = (over: Partial<Fabric>): Fabric =>
  ({ id: 'f1', category: 'accessory', brand: 'Korniş', model: 'Alüminyum', color: null, unit: 'mt', unitPrice: 150, ...over }) as Fabric;

const empty: LineItemFormState = { name: '', unit: 'mt', quantityText: '', priceText: '', fromCatalog: false };

describe('lineItemFormMode', () => {
  it('yeni kalem + katalogdan -> summary', () => expect(lineItemFormMode(null, true)).toBe('summary'));
  it('yeni kalem + elle -> full', () => expect(lineItemFormMode(null, false)).toBe('full'));
  it('kayıtlı kalem her zaman full', () => {
    const initial = { name: 'a', quantity: 1, unit: 'mt', unitPrice: 1 };
    expect(lineItemFormMode(initial, true)).toBe('full');
    expect(lineItemFormMode(initial, false)).toBe('full');
  });
});

describe('katalog seçimi ve Elle Gir', () => {
  it('seçim Miktarı korur, kayıttan doldurur', () => {
    const typed = { ...empty, quantityText: '3,5' };
    const picked = applyCatalogPick(typed, fabric({ unit: 'm2', unitPrice: 670.5 }));
    expect(picked).toMatchObject({ name: 'Korniş – Alüminyum', unit: 'm2', priceText: '670,5', quantityText: '3,5', fromCatalog: true });
  });
  it('Değiştir: yeni seçim kartı ve fiyatı yeniler, Miktar durur', () => {
    const first = applyCatalogPick({ ...empty, quantityText: '2' }, fabric({}));
    const second = applyCatalogPick(first, fabric({ id: 'f2', model: 'Ahşap', unitPrice: 200 }));
    expect(second).toMatchObject({ name: 'Korniş – Ahşap', priceText: '200', quantityText: '2', fromCatalog: true });
  });
  it('Elle Gir değerleri dolu bırakır', () => {
    const picked = applyCatalogPick({ ...empty, quantityText: '4' }, fabric({}));
    expect(leaveCatalogSummary(picked)).toEqual({ ...picked, fromCatalog: false });
  });
  it('kaydedilen girdi düzeltilmiş fiyatla bugünkü buildOrderItemInput sonucu', () => {
    const picked = { ...applyCatalogPick(empty, fabric({})), quantityText: '3', priceText: '140' };
    expect(buildOrderItemInput(picked)).toEqual({ ok: true, input: { name: 'Korniş – Alüminyum', quantity: 3, unit: 'mt', unitPrice: 140 } });
  });
  it('Miktar boşken de kaydedilebilir (null)', () => {
    const picked = applyCatalogPick(empty, fabric({}));
    expect(buildOrderItemInput(picked)).toEqual({ ok: true, input: { name: 'Korniş – Alüminyum', quantity: null, unit: 'mt', unitPrice: 150 } });
  });
});

describe('catalogCardPriceText', () => {
  it('fiyatlı', () => expect(catalogCardPriceText({ unit: 'mt', unitPrice: 150 })).toBe('150 TL / mt'));
  it('fiyatsız yalnız birim', () => expect(catalogCardPriceText({ unit: 'm2', unitPrice: null })).toBe('m²'));
});
