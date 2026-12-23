import { MONEY_PARSE_ERROR, moneyTextError, validateProductVariant } from '@shared/domain/catalog';
import { createMechanical } from '@shared/domain/product';
import type { LayerAddon, ProductLayer } from '@shared/domain/types';
import { pricingRowModel } from '../screens/measurement/components/pricingRowModel';

// Teslim Revize AN6: perde toplamı (ek kalemler dahil) ve tek para hata metni.

const addon = (quantity: number | null, unitPrice: number | null): LayerAddon => ({
  id: `a${quantity}${unitPrice}`, name: 'Slim farkı', unit: 'm2', quantity, unitPrice, source: 'variant', supplyStatus: 'not_ordered', supplyOrderedAt: null,
});
function layer(addons: LayerAddon[]): ProductLayer {
  const base = createMechanical('stor', null);
  return { ...base, pricing: { ...base.pricing, quantity: 2, unitPrice: 950 }, addons } as ProductLayer;
}
const BASE = '2,00 m² × 950 = 1.900 TL';

describe('hızlı menü hesap satırı (AO1: eski withAddonsTotalText yerine)', () => {
  it('ek kalem yoksa satır aynen (pricingAmountLine)', () => {
    expect(pricingRowModel(layer([]), [], []).quickCalc).toBe(BASE);
  });
  it('tutarlı ek kalem varsa formül', () => {
    expect(pricingRowModel(layer([addon(2, 1250)]), [], []).quickCalc).toBe('1.900 + 2.500 = 4.400 TL');
  });
  it('yalnız tutarsız (miktar/fiyat boş) ek kalem varsa satır aynen', () => {
    expect(pricingRowModel(layer([addon(null, 500), addon(2, null)]), [], []).quickCalc).toBe(BASE);
  });
  it('amountLine değişmez (sağ panel satırı)', () => {
    expect(pricingRowModel(layer([addon(2, 1250)]), [], []).amountLine).toBe(BASE);
  });
});

describe('para hata metni', () => {
  it('moneyTextError: boş hata değil; ayrıştırılamayan MONEY_PARSE_ERROR', () => {
    expect(MONEY_PARSE_ERROR).toBe('Geçersiz tutar. Ondalık için virgül kullanın (12,5).');
    expect(moneyTextError('')).toBeNull();
    expect(moneyTextError('1.250')).toBeNull();
    expect(moneyTextError('12.5')).toBe(MONEY_PARSE_ERROR);
    expect(moneyTextError('abc')).toBe(MONEY_PARSE_ERROR);
  });
  it('tür tutarı doğrulaması aynı metni döner', () => {
    expect(validateProductVariant('X', '12.5', 'jaluzi', [])).toEqual({ ok: false, error: MONEY_PARSE_ERROR });
  });
});
