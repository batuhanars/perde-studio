import { FREE_LIST_VARIANT_TYPES, hasVariantPicker, VARIANT_PRODUCT_TYPES, type ProductVariant } from './catalog';
import { syncVariantAddon, withVariantSelected } from './layerAddons';
import { createMechanical, createTul } from './product';
import type { ProductLayer } from './types';

// Teslim Revize AN4: serbest listeli tür yolu ürün tipinden bağımsız; tül burada YALNIZ varsayımsal (gerçek sabite eklenmez).

const TUL_FREE = ['tul'] as const;
const variant = (productType: ProductVariant['productType'], unitPrice: number | null = 500): ProductVariant => ({
  id: `v-${productType}`, productType, sortIndex: 0, name: 'Çift Kat', unit: 'mt', unitPrice, optionKey: null, archivedAt: null,
});

describe('serbest listeli tür sabiti', () => {
  it('bugün yalnız jaluzi; seçici yalnız onda; birleşim plise de içerir', () => {
    expect(FREE_LIST_VARIANT_TYPES).toEqual(['jaluzi']);
    expect(VARIANT_PRODUCT_TYPES).toEqual(['jaluzi', 'plise']);
    expect(hasVariantPicker('jaluzi')).toBe(true);
    expect(hasVariantPicker('tul')).toBe(false);
    expect(hasVariantPicker('plise')).toBe(false);
  });

  it('gerçek sabitle tül katmanında seçim no-op', () => {
    const tul = createTul();
    expect(withVariantSelected(tul, 'v-tul', [variant('tul')])).toBe(tul);
  });
});

describe('tül serbest listeye eklenmiş gibi (parametreli)', () => {
  it('seçim variantId yazar, fark kalemi açar (tür birimi mt = tül birimi), fiyat/birime dokunmaz; kaldırınca siler', () => {
    const tul = { ...createTul(), pricing: { ...createTul().pricing, quantity: 9, unitPrice: 100 } } as ProductLayer;
    const picked = withVariantSelected(tul, 'v-tul', [variant('tul')], TUL_FREE);
    expect(picked.pricing).toMatchObject({ variantId: 'v-tul', unitPrice: 100, quantity: 9 });
    expect(picked.addons).toMatchObject([{ source: 'variant', name: 'Çift Kat farkı', unit: 'mt', quantity: 9, unitPrice: 500 }]);
    const cleared = withVariantSelected(picked, null, [variant('tul')], TUL_FREE);
    expect(cleared.addons).toEqual([]);
    expect(syncVariantAddon(picked, picked, [variant('tul')], TUL_FREE)).toBe(picked);
  });

  it('başka ürün tipinin türü (jaluzi türü) tüle seçilemez; mekanik katmanda seçici yok', () => {
    const tul = createTul();
    expect(withVariantSelected(tul, 'v-jaluzi', [variant('jaluzi')], TUL_FREE)).toBe(tul);
    const stor = createMechanical('stor', null);
    expect(withVariantSelected(stor, 'v-tul', [variant('tul')], TUL_FREE)).toBe(stor);
  });
});
