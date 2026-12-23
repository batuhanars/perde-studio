import { layerCalcLines, NO_PRICE_TEXT, quickCalcText, UNCOUNTED_TEXT } from './layerCalc';
import { layerTotal } from './pricing';
import { createMechanical } from './product';
import type { LayerAddon, ProductLayer } from './types';

// Teslim Revize AO1: ortak hesap satırları ve kısa formül.

const addon = (id: string, name: string, quantity: number | null, unitPrice: number | null, source: LayerAddon['source'] = 'manual', unit: LayerAddon['unit'] = 'adet'): LayerAddon => ({
  id, name, unit, quantity, unitPrice, source, supplyStatus: 'not_ordered', supplyOrderedAt: null,
});
function jaluzi(quantity: number | null, unitPrice: number | null, addons: LayerAddon[]): ProductLayer {
  const base = createMechanical('jaluzi', null);
  return { ...base, pricing: { ...base.pricing, quantity, unitPrice }, addons } as ProductLayer;
}

describe('layerCalcLines', () => {
  it('ek kalemsiz: yalnız taban satırı, toplam = layerTotal', () => {
    const layer = jaluzi(5, 950, []);
    const calc = layerCalcLines(layer);
    expect(calc.lines).toHaveLength(1);
    expect(calc.lines[0]).toMatchObject({ name: 'Jaluzi', addonId: null, source: null, total: 4750, counted: true, text: '5,00 m² × 950 = 4.750 TL' });
    expect(calc.total).toBe(layerTotal(layer));
    expect(calc.uncounted).toBe(0);
  });

  it('fark + elle kalem: sırayla, kaynaklarıyla', () => {
    const layer = jaluzi(5, 950, [addon('a1', 'Kumas Picasso farkı', 5, 1250, 'variant', 'm2'), addon('a2', 'Montaj', 1, 500)]);
    const calc = layerCalcLines(layer);
    expect(calc.lines.map((line) => [line.name, line.source, line.total])).toEqual([
      ['Jaluzi', null, 4750],
      ['Kumas Picasso farkı', 'variant', 6250],
      ['Montaj', 'manual', 500],
    ]);
    expect(calc.lines[1].text).toBe('5,00 m² × 1.250 = 6.250 TL');
    expect(calc.total).toBe(11500);
  });

  it('sayılmayan kalem: miktar boş, fiyat boş', () => {
    const layer = jaluzi(5, 950, [addon('a1', 'Motor', null, 800), addon('a2', 'Süs', 1, null)]);
    const calc = layerCalcLines(layer);
    expect(calc.lines[1]).toMatchObject({ counted: false, total: null, quantityText: '—', totalText: UNCOUNTED_TEXT });
    expect(calc.lines[2]).toMatchObject({ counted: false, priceText: NO_PRICE_TEXT, totalText: UNCOUNTED_TEXT });
    expect(calc.uncounted).toBe(2);
    expect(calc.total).toBe(4750);
  });

  it('taban fiyatı boş: taban sayılmaz, toplam yalnız ek kalemler', () => {
    const layer = jaluzi(5, null, [addon('a1', 'Montaj', 1, 400)]);
    const calc = layerCalcLines(layer);
    expect(calc.lines[0].counted).toBe(false);
    expect(calc.uncounted).toBe(1);
    expect(calc.total).toBe(400);
  });
});

describe('quickCalcText', () => {
  it('ek kalem yok: pricingAmountLine aynen, pile adı dahil', () => {
    expect(quickCalcText(jaluzi(5, 950, []))).toBe('5,00 m² × 950 = 4.750 TL');
    expect(quickCalcText(jaluzi(5, 950, []), "3'lü")).toBe("3'lü · 5,00 m² × 950 = 4.750 TL");
  });
  it('1 ek kalem', () => {
    expect(quickCalcText(jaluzi(5, 950, [addon('a1', 'F', 5, 1250, 'variant', 'm2')]))).toBe('4.750 + 6.250 = 11.000 TL');
  });
  it('2 ek kalem', () => {
    const layer = jaluzi(5, 950, [addon('a1', 'F', 5, 1250, 'variant', 'm2'), addon('a2', 'M', 1, 500)]);
    expect(quickCalcText(layer)).toBe('4.750 + 6.250 + 500 = 11.500 TL');
  });
  it('3+ ek kalem', () => {
    const layer = jaluzi(5, 950, [addon('a1', 'A', 1, 3000), addon('a2', 'B', 1, 2000), addon('a3', 'C', 1, 2750)]);
    expect(quickCalcText(layer)).toBe('4.750 + 3 ek kalem = 12.500 TL');
  });
  it('sayılmayan ek kalem formüle girmez', () => {
    const layer = jaluzi(5, 950, [addon('a1', 'A', 1, 3000), addon('a2', 'B', null, 2000)]);
    expect(quickCalcText(layer)).toBe('4.750 + 3.000 = 7.750 TL');
    expect(quickCalcText(jaluzi(5, 950, [addon('a2', 'B', null, 2000)]))).toBe('5,00 m² × 950 = 4.750 TL');
  });
  it('taban tutarı yok', () => {
    expect(quickCalcText(jaluzi(5, null, [addon('a1', 'Montaj', 1, 400)]))).toBe('Perde fiyatı girilmedi · Ek kalemler 400 TL');
  });
});
