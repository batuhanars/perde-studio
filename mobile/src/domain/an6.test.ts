import { MONEY_PARSE_ERROR, moneyTextError, validateProductVariant } from './catalog';
import { createMechanical } from './product';
import { withAddonsTotalText } from './pricing';
import type { LayerAddon, ProductLayer } from './types';
import { pricingRowModel } from '../screens/measurement/components/pricingRowModel';

// Teslim Revize AN6: perde toplamı (ek kalemler dahil) ve tek para hata metni.

const addon = (quantity: number | null, unitPrice: number | null): LayerAddon => ({
  id: `a${quantity}${unitPrice}`, name: 'Slim farkı', unit: 'm2', quantity, unitPrice, source: 'variant', supplyStatus: 'not_ordered',
});
function layer(addons: LayerAddon[]): ProductLayer {
  const base = createMechanical('stor', null);
  return { ...base, pricing: { ...base.pricing, quantity: 2, unitPrice: 950 }, addons } as ProductLayer;
}
const BASE = '2,00 m² × 950 TL = 1.900 TL';

describe('withAddonsTotalText (fiyat penceresi alt satırı + hızlı menü)', () => {
  it('ek kalem yoksa satır aynen', () => {
    expect(withAddonsTotalText(BASE, layer([]))).toBe(BASE);
  });
  it('tutarlı ek kalem varsa ek kalemler dahil toplam eklenir', () => {
    expect(withAddonsTotalText(BASE, layer([addon(2, 1250)]))).toBe(`${BASE} · Ek kalemlerle 4.400 TL`);
  });
  it('yalnız tutarsız (miktar/fiyat boş) ek kalem varsa satır aynen', () => {
    expect(withAddonsTotalText(BASE, layer([addon(null, 500), addon(2, null)]))).toBe(BASE);
  });
  it('hızlı menü modeli aynı yardımcıdan: amountLine değişmez, amountLineWithAddons ek kalemli', () => {
    const model = pricingRowModel(layer([addon(2, 1250)]), [], []);
    expect(model.amountLine).toBe('2,00 m² × 950 = 1.900 TL');
    expect(model.amountLineWithAddons).toBe('2,00 m² × 950 = 1.900 TL · Ek kalemlerle 4.400 TL');
    expect(pricingRowModel(layer([]), [], []).amountLineWithAddons).toBe(model.amountLine);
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
