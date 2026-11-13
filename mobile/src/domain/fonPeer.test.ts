import { defaultShopSettings, type PleatType } from './catalog';
import { buildOrderDocument, type OrderDocumentInput } from './document';
import { windowMissing } from './missing';
import type { Order } from './order';
import { recomputeAutoQuantities, suggestedQuantity } from './pricing';
import { createFon, effectiveFonHeight, effectiveFonWidth, emptyPricing, productSizeChips } from './product';
import type { FonLayer, ProductLayer, Room, Window } from './types';

const PLEATS: PleatType[] = [{ id: 'p3', sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null }];
const SETTINGS = { ...defaultShopSettings(), fabricAllowanceCm: 20 };

function fon(side: 'left' | 'right', width: number | null, height: number | null, extra: Partial<FonLayer> = {}): FonLayer {
  return { ...createFon(side), id: `fon-${side}-${Math.random()}`, width, height, pricing: { ...emptyPricing(), pleatTypeId: 'p3' }, ...extra };
}

function windowOf(layers: ProductLayer[]): Window {
  return {
    id: 'w1',
    sortIndex: 0,
    widthSegments: [{ id: 's1', sortIndex: 0, kind: 'glass', width: 300, note: null }],
    leftHeight: 250,
    rightHeight: 250,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

describe('eş fon ön değeri (Teslim G3)', () => {
  it('boş eksen eşin girilmiş değerini alır; iki eksen bağımsız', () => {
    const left = fon('left', 150, 250);
    const right = fon('right', null, null);
    const layers = [left, right];
    expect(effectiveFonWidth(right, layers)).toBe(150);
    expect(effectiveFonHeight(right, layers)).toBe(250);
    expect(effectiveFonWidth(left, layers)).toBe(150);

    const partial = fon('right', 140, null);
    expect(effectiveFonWidth(partial, [left, partial])).toBe(140); // kendi değeri üstün
    expect(effectiveFonHeight(partial, [left, partial])).toBe(250); // yükseklik hâlâ eşten
  });

  it('zincir yok: eşin türetilmiş değeri kullanılmaz', () => {
    const left = fon('left', null, null);
    const right = fon('right', null, 200);
    expect(effectiveFonWidth(left, [left, right])).toBeNull();
    expect(effectiveFonHeight(left, [left, right])).toBe(200);
    expect(effectiveFonHeight(right, [left, right])).toBe(200);
  });

  it('tek fon ya da aynı tarafta iki fon: ön değer yok', () => {
    const only = fon('left', null, null);
    expect(effectiveFonWidth(only, [only])).toBeNull();
    const a = fon('left', 100, 240);
    const b = fon('left', null, null);
    expect(effectiveFonWidth(b, [a, b])).toBeNull();
    const c = fon('right', 90, 200);
    expect(effectiveFonWidth(b, [a, b, c])).toBeNull(); // 3 fon
  });

  it('panel çipi: türetilmiş değer fromWindow (soluk), gerçekten boşsa değil', () => {
    const left = fon('left', 150, null);
    const right = fon('right', null, null);
    const win = windowOf([left, right]);
    const chips = productSizeChips(right, win);
    expect(chips.width).toEqual({ value: 150, fromWindow: true });
    expect(chips.height).toEqual({ value: null, fromWindow: false });
    expect(productSizeChips(left, win).width).toEqual({ value: 150, fromWindow: false });
  });

  it('önerilen miktar eşin genişliğini kullanır', () => {
    const left = fon('left', 100, 250);
    const right = fon('right', null, null);
    const win = windowOf([left, right]);
    expect(suggestedQuantity(right, win, PLEATS, SETTINGS)).toBeCloseTo((100 * 3 + 20) / 100, 10);
    expect(suggestedQuantity(right, windowOf([right]), PLEATS, SETTINGS)).toBeNull();
  });

  it('eşin genişliği değişince otomatik miktar izler; elle girilen değişmez', () => {
    const left = fon('left', 100, 250);
    const right = fon('right', null, null);
    const before = windowOf([left, right]);
    const after = windowOf([{ ...left, width: 120 }, right]);
    const result = recomputeAutoQuantities(before, after, PLEATS, SETTINGS);
    expect(result.productLayers[1].pricing.quantity).toBeCloseTo((120 * 3 + 20) / 100, 10);

    const manual = { ...right, pricing: { ...right.pricing, quantity: 9, quantityManual: true } };
    const kept = recomputeAutoQuantities(windowOf([left, manual]), windowOf([{ ...left, width: 120 }, manual]), PLEATS, SETTINGS);
    expect(kept.productLayers[1].pricing.quantity).toBe(9);
  });

  it('eksik ölçü sayısı türetilmiş değeri dolu sayar', () => {
    const left = fon('left', 150, 250);
    const right = fon('right', null, null);
    expect(windowMissing(windowOf([left, right])).measurements).toBe(0);
    expect(windowMissing(windowOf([right])).measurements).toBe(2);
    expect(windowMissing(windowOf([fon('left', 150, null), fon('right', null, null)])).measurements).toBe(2);
  });

  it('belge satırı: eşten gelen ölçü yazılır', () => {
    const left = fon('left', 150, 250);
    const right = fon('right', null, null);
    const room: Room = { id: 'r1', sortIndex: 0, name: 'Salon', windows: [windowOf([left, right])] };
    const order = {
      id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: '2026-10-01T10:00:00.000Z', deliveryDate: null,
      modelNo: null, note: null, archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, deposit: null, payments: [], lockedAt: null,
      contract: null, items: [], rooms: [room],
    } as unknown as Order;
    const input: OrderDocumentInput = {
      order,
      customer: { name: 'K', address: null, phone: null },
      shop: { ...SETTINGS, shopName: 'S', shopAddress: null, shopPhone: null, shopLogo: null, shopTaxOffice: null, shopTaxNumber: null },
      fabrics: [],
      pleatTypes: PLEATS,
    };
    const lines = buildOrderDocument(input, 'quote').rooms[0].windows[0].lines;
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.width.text).toBe('150');
      expect(line.height.text).toBe('250');
      expect(line.width.missing).toBe(false);
    }
  });
});
