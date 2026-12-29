import { createFon, createTul } from './product';
import { initialProductSection, productAmountText, productSectionAfterFabric } from './quickProductPage';
import type { ProductLayer } from './types';

const priced = <T extends ProductLayer>(layer: T, patch: Partial<ProductLayer['pricing']>): T => ({
  ...layer,
  pricing: { ...layer.pricing, ...patch },
});

describe('ürün sayfasının ilk açık bölümü', () => {
  it('eksik ölçü ya da hiç seçim yoksa ölçü', () => {
    expect(initialProductSection({ missing: true, total: 100 }, priced(createFon('left'), { fabricId: 'k' }))).toBe('size');
    expect(initialProductSection({ missing: false, total: 0 }, createTul())).toBe('size');
  });

  it('seçim var, tutar yoksa fiyat; tutar tamamsa hiçbiri', () => {
    expect(initialProductSection({ missing: false, total: 0 }, priced(createTul(), { fabricId: 'k' }))).toBe('price');
    const full = priced(createTul(), { fabricId: 'k', quantity: 5, unitPrice: 100 });
    expect(initialProductSection({ missing: false, total: 500 }, full)).toBeNull();
  });
});

describe('kumaş seçince açılan bölüm', () => {
  it('pileli üründe pile seçilmemişse pile, seçiliyse fiyat', () => {
    expect(productSectionAfterFabric(createTul())).toBe('pleat');
    expect(productSectionAfterFabric(priced(createTul(), { pleatTypeId: 'p' }))).toBe('price');
  });
});

describe('ürünün tutarı', () => {
  it('toplama giren satır yoksa soru işareti, varsa toplam', () => {
    expect(productAmountText([createTul()])).toBe('?');
    expect(productAmountText([priced(createTul(), { quantity: 5, unitPrice: 100 })])).toBe('500 TL');
  });
});
