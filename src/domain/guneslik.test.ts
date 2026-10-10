import { windowMissing } from './missing';
import { orderSummary } from './order';
import {
  createFon,
  createGuneslik,
  createTul,
  effectiveWidth,
  isMeasuredProduct,
  productLayerLabels,
  productSizeText,
} from './product';
import type { Window } from './types';

function windowWith(layers: Window['productLayers']): Window {
  return {
    id: 'w1',
    sortIndex: 0,
    widthSegments: [{ id: 's0', sortIndex: 0, kind: 'wall', width: 100, note: null }],
    leftHeight: 200,
    rightHeight: 200,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

describe('güneşlik (Fiyat F8)', () => {
  it('ölçüsüz ve fiyatsız doğar; birden çok güneşlik ayrı id alır', () => {
    const a = createGuneslik();
    const b = createGuneslik();
    expect(a).toMatchObject({
      type: 'guneslik',
      width: null,
      height: null,
      note: null,
      pricing: { fabricId: null, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null },
    });
    expect(a.id).not.toBe(b.id);
  });

  it('tek güneşlik "Güneşlik", birden fazlaysa "Güneşlik 1", "Güneşlik 2"', () => {
    expect(productLayerLabels([createTul(), createGuneslik()])).toEqual(['Tül', 'Güneşlik']);
    expect(productLayerLabels([createGuneslik(), createTul(), createGuneslik()])).toEqual([
      'Güneşlik 1',
      'Tül',
      'Güneşlik 2',
    ]);
  });

  it('tülle aynı pencerede durur; eksik ölçü sayımına girmez, ölçü satırı yok', () => {
    const win = windowWith([createTul(), createGuneslik(), createGuneslik(), createFon('left')]);
    // yalnız fonun G ve Y'si eksik: tül ve iki güneşlik sayılmaz
    expect(windowMissing(win).measurements).toBe(2);
    expect(isMeasuredProduct(createGuneslik())).toBe(false);
    expect(productSizeText(createGuneslik())).toBeNull();
  });

  it('geçerli genişlik: kendi genişliği, yoksa pencere toplamı (tülle aynı kural)', () => {
    const win = windowWith([]);
    expect(effectiveWidth(createGuneslik(), win.widthSegments)).toBe(100);
    expect(effectiveWidth({ ...createGuneslik(), width: 370 }, win.widthSegments)).toBe(370);
  });

  it('sipariş özetinde Fon ile Stor arasında durur', () => {
    const order = {
      rooms: [
        {
          id: 'r1',
          sortIndex: 0,
          name: 'Oda 1',
          windows: [windowWith([createGuneslik(), createTul(), createFon('right')])],
        },
      ],
    };
    expect(orderSummary(order)).toBe('Tül, Fon, Güneşlik · 1 pencere');
  });
});
