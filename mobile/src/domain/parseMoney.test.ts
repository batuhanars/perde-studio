import { buildFabricInput, buildLineItemCatalogSave, defaultShopSettings, validateProductVariant } from '@shared/domain/catalog';
import { parseMoney, parseNum } from '@shared/domain/measurement';
import { buildOrderItemInput } from '@shared/domain/orderSummary';
import { useCatalogStore } from '../store/catalogStore';

// Teslim Revize AN5: para alanında binlik ayraç. Nokta yalnız üçlü grup, virgül ondalık.

describe('parseMoney', () => {
  it.each([
    ['1250', 1250],
    ['1250,5', 1250.5],
    ['1.250', 1250],
    ['1.250,50', 1250.5],
    ['12.500.000', 12500000],
    ['0', 0],
    ['0,5', 0.5],
    ['  850 ', 850],
  ])('geçerli %s -> %s', (text, expected) => {
    expect(parseMoney(text)).toBe(expected);
  });

  it.each(['12.5', '1.25', '1.2500', '1,250.5', '1.2', '.5', '1.', '1250.', ',5', '1,', '', '   ', '-5', '-1.250', 'abc', '1e3', '0x1f', '1 250', '1.250.5', '1.25.000', '1,2,3'])(
    'geçersiz %p -> null',
    (text) => {
      expect(parseMoney(text)).toBeNull();
    }
  );

  it('parseNum değişmedi (ölçü/miktar/katsayı)', () => {
    expect(parseNum('1.250')).toBe(1.25);
    expect(parseNum('5,6')).toBe(5.6);
  });
});

describe('her TL alanı parseMoney kullanır', () => {
  beforeEach(() => {
    useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
  });

  it('katalog kaydı birim fiyatı (buildFabricInput)', () => {
    const form = { category: 'fabric' as const, brand: 'A', model: 'B', color: '', unit: 'mt' as const };
    expect(buildFabricInput({ ...form, priceText: '1.250' })).toMatchObject({ ok: true, input: { unitPrice: 1250 } });
    expect(buildFabricInput({ ...form, priceText: '12.5' })).toEqual({ ok: false });
  });

  it('tür tutarı (validateProductVariant) ve plise satır kaydı', () => {
    expect(validateProductVariant('X', '1.250,50', 'jaluzi', [])).toMatchObject({ ok: true, unitPrice: 1250.5 });
    expect(validateProductVariant('X', '12.5', 'jaluzi', [])).toMatchObject({ ok: false });
    expect(useCatalogStore.getState().setPliseKindPrice('slim', '1.250', 'adet')).toEqual({ ok: true });
    expect(useCatalogStore.getState().productVariants[0]).toMatchObject({ optionKey: 'slim', unitPrice: 1250 });
    expect(useCatalogStore.getState().setPliseKindPrice('slim', '1.25', 'adet').ok).toBe(false);
    expect(useCatalogStore.getState().productVariants[0].unitPrice).toBe(1250);
  });

  it('kalem birim fiyatı (ek kalem + aksesuar formu: buildOrderItemInput); miktar parseNum kalır', () => {
    const base = { name: 'Korniş', unit: 'mt' as const, quantityText: '2,5' };
    expect(buildOrderItemInput({ ...base, priceText: '1.250' })).toMatchObject({ ok: true, input: { unitPrice: 1250, quantity: 2.5 } });
    expect(buildOrderItemInput({ ...base, priceText: '12.5' })).toEqual({ ok: false });
    expect(buildOrderItemInput({ ...base, quantityText: '1.250', priceText: '' })).toMatchObject({ input: { quantity: 1.25 } });
  });

  it('Kataloğa da kaydet fiyatı', () => {
    const values = { category: 'side_product' as const, brand: 'K', model: 'M', unit: 'mt' as const };
    expect(buildLineItemCatalogSave({ ...values, priceText: '1.250' }, [])).toMatchObject({ ok: true, input: { unitPrice: 1250 } });
    expect(buildLineItemCatalogSave({ ...values, priceText: '12.5' }, [])).toMatchObject({ ok: false });
  });
});
