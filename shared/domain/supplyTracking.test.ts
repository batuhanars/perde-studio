import type { Brand } from './brand';
import type { Fabric } from './catalog';
import type { Order, OrderItem } from './order';
import { supplyOrdersByDay, supplyTracking, type SupplyTrackingInput, supplyDetailText } from './supplyTracking';
import type { SupplyStatus } from './supplyStatus';
import type { LayerAddon, ProductLayer, Window } from './types';

const at = '2026-01-01T00:00:00.000Z';
const brand = (id: string, name: string): Brand => ({ id, name, supplierName: null, phone: '0212', email: null, address: null, note: null, createdAt: at, archivedAt: null });
const fabric = (id: string, brandName: string, brandId: string | null): Fabric => ({
  id, category: 'fabric', brand: brandName, brandId, model: `Model ${id}`, color: 'Gold', unit: 'mt', unitPrice: 670, priceUpdatedAt: null, lastUsedAt: null, createdAt: at, archivedAt: null,
});

const tul = (id: string, fabricId: string | null, supplyStatus: SupplyStatus, extra: Partial<{ included: boolean; addons: LayerAddon[]; supplyOrderedAt: string | null }> = {}): ProductLayer =>
  ({
    id, type: 'tul', included: true, supplyStatus, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, width: 200, height: 250,
    pricing: { fabricId, variantId: null, pleatTypeId: null, quantity: 5, quantityManual: false, unitPrice: 670 }, note: null, ...extra,
  }) as ProductLayer;

const addon = (id: string, supplyStatus: SupplyStatus): LayerAddon => ({ id, name: 'Motor', unit: 'adet', quantity: 1, unitPrice: 100, source: 'manual', supplyStatus, supplyOrderedAt: null });
const item = (id: string, supplyStatus: SupplyStatus): OrderItem => ({ id, name: 'Korniş', quantity: 3, unit: 'mt', unitPrice: null, supplyStatus, supplyOrderedAt: null });
const win = (layers: ProductLayer[]): Window => ({ id: 'w', sortIndex: 0, widthSegments: [], leftHeight: 250, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null });

function order(id: string, number: number, layers: ProductLayer[], extra: Partial<Order> = {}): Order {
  return {
    id, customerId: 'c1', number, status: 'measuring', orderDate: at, deliveryDate: null, modelNo: null, note: null, archivedAt: null,
    discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: null, depositMethod: null,
    payments: [], lockedAt: at, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [{ id: `r-${id}`, sortIndex: 0, name: 'Salon', windows: [win(layers)] }], ...extra,
  };
}

const input = (orders: Order[], extra: Partial<SupplyTrackingInput> = {}): SupplyTrackingInput => ({
  orders,
  customers: [{ id: 'c1', name: 'Ayşe', archivedAt: null }, { id: 'c2', name: 'Arşivli', archivedAt: at }],
  fabrics: [fabric('f1', 'Şahin', 'b1'), fabric('f2', 'Çınar', null)],
  pleatTypes: [],
  variants: [],
  brands: [brand('b1', 'Şahin'), brand('b2', 'Çınar')],
  reminderDays: 3,
  today: '2026-12-23',
  ...extra,
});

const keys = (result: ReturnType<typeof supplyTracking>) => result.groups.flatMap((group) => group.rows.map((row) => row.key));

describe('supplyTracking: giren işler ve satırlar', () => {
  it('arşivli, iptal ve müşterisi arşivde olan iş girmez', () => {
    const layers = (id: string) => [tul(id, 'f1', 'ordered')];
    const result = supplyTracking(input([
      order('a', 1, layers('ok')),
      order('b', 2, layers('archived'), { archivedAt: at }),
      order('c', 3, layers('cancelled'), { cancelledAt: at }),
      order('d', 4, layers('archivedCustomer'), { customerId: 'c2' }),
    ]));
    expect(keys(result)).toEqual(['ok']);
    expect(result.total).toBe(1);
  });

  it('tamamlanan işte mağazada olmayan her satır; dahil olmayan katman ve ek kalemi girmez', () => {
    const result = supplyTracking(input([
      order('a', 1, [
        tul('l1', 'f1', 'not_ordered', { addons: [addon('a1', 'in_production'), addon('a2', 'in_shop')] }),
        tul('l2', 'f1', 'in_shop'),
        tul('l3', 'f1', 'ordered', { included: false, addons: [addon('a3', 'ordered')] }),
      ], { items: [item('i1', 'ordered'), item('i2', 'in_shop')] }),
    ]));
    expect(keys(result)).toEqual(['l1', 'a1', 'i1']);
    expect(result.counts).toEqual({ not_ordered: 1, ordered: 1, in_production: 1 });
    expect(result.openUnorderedCount).toBe(0);
  });

  it('açık işte yalnız siparişi verilmişler; edilmemişler sayılır ve istenince girer', () => {
    const orders = [order('a', 1, [tul('l1', 'f1', 'not_ordered', { addons: [addon('a1', 'ordered')] }), tul('l2', 'f1', 'in_production')], { lockedAt: null, items: [item('i1', 'not_ordered')] })];
    const closed = supplyTracking(input(orders));
    expect(keys(closed)).toEqual(['l2', 'a1']);
    expect(closed.openUnorderedCount).toBe(2);
    const shown = supplyTracking(input(orders, { includeOpenUnordered: true }));
    expect(keys(shown)).toEqual(['l1', 'l2', 'a1', 'i1']);
    expect(shown.openUnorderedCount).toBe(2);
  });
});

describe('supplyTracking: gruplar, satır ve sıra', () => {
  it('markalar Türkçe sıralı, sonra ürünü seçilmemiş, en sonda ek parça ve aksesuar', () => {
    const result = supplyTracking(input([
      order('a', 1, [tul('l1', 'f1', 'ordered'), tul('l2', null, 'ordered', { addons: [addon('a1', 'ordered')] }), tul('l3', 'f2', 'ordered')]),
    ]));
    expect(result.groups.map((group) => [group.name, group.kind, group.brand?.id ?? null])).toEqual([
      ['Çınar', 'brand', 'b2'],
      ['Şahin', 'brand', 'b1'],
      ['Ürünü seçilmemiş', 'no_product', null],
      ['Ek parça ve aksesuar', 'extra', null],
    ]);
  });

  it('satır alanları; fiyat alanı yok', () => {
    const result = supplyTracking(input([order('a', 24, [tul('l1', 'f1', 'ordered')], { deliveryDate: '2026-12-30', items: [item('i1', 'ordered')] })]));
    expect(result.groups[0].rows[0]).toEqual({
      key: 'l1', target: { kind: 'layer', layerId: 'l1' }, orderId: 'a', orderNumber: 24, customerId: 'c1', customerName: 'Ayşe',
      place: 'Salon', type: 'Tül', model: 'Model f1', color: 'Gold', size: '200 × 250', quantity: '5,00 mt', status: 'ordered',
      deliveryDate: '2026-12-30', waitingDays: null, waitingLabel: null, delivery: null,
    });
    expect(result.groups[1].rows[0]).toMatchObject({ target: { kind: 'item', itemId: 'i1' }, place: null, type: 'Aksesuar', model: 'Korniş', color: null, size: '—', quantity: '3,00 mt' });
  });

  it('grup içi: teslim tarihi yakından uzağa (boşlar sonda), sonra iş numarası, sonra işteki sıra', () => {
    const one = (id: string, number: number, deliveryDate: string | null) => order(id, number, [tul(`${id}-1`, 'f1', 'ordered'), tul(`${id}-2`, 'f1', 'ordered')], { deliveryDate });
    const result = supplyTracking(input([one('n', 1, null), one('late', 2, '2027-01-05'), one('b', 9, '2026-12-25'), one('a', 3, '2026-12-25')]));
    expect(keys(result)).toEqual(['a-1', 'a-2', 'b-1', 'b-2', 'late-1', 'late-2', 'n-1', 'n-2']);
  });
});

describe('supplyTracking: gün ve teslim uyarısı', () => {
  const waiting = (status: SupplyStatus, supplyOrderedAt: string | null) =>
    supplyTracking(input([order('a', 1, [tul('l1', 'f1', status, { supplyOrderedAt })])])).groups[0].rows[0].waitingLabel;

  it('İstanbul takvim günü farkı; not_ordered ya da tarihsizde boş', () => {
    // 22 Aralık 21:30 UTC = İstanbul 23 Aralık 00:30.
    expect(waiting('ordered', '2026-12-22T21:30:00.000Z')).toBe('bugün');
    expect(waiting('ordered', '2026-12-22T20:30:00.000Z')).toBe('1 gündür');
    expect(waiting('in_production', '2026-12-20T09:00:00.000Z')).toBe('3 gündür');
    expect(waiting('ordered', null)).toBeNull();
    expect(waiting('not_ordered', '2026-12-20T09:00:00.000Z')).toBeNull();
  });

  const warning = (deliveryDate: string | null, reminderDays: number | null = 3) =>
    supplyTracking(input([order('a', 1, [tul('l1', 'f1', 'ordered')], { deliveryDate })], { reminderDays })).groups[0].rows[0].delivery?.label ?? null;

  it('geçti, bugün, yarın, N gün; hatırlatma günü dışında yok', () => {
    expect(warning('2026-12-22')).toBe('Teslim günü geçti');
    expect(warning('2026-12-23')).toBe('Teslim bugün');
    expect(warning('2026-12-24')).toBe('Teslim yarın');
    expect(warning('2026-12-26')).toBe('Teslime 3 gün');
    expect(warning('2026-12-27')).toBeNull();
    expect(warning(null)).toBeNull();
    expect(warning('2026-12-23', 0)).toBe('Teslim bugün');
  });

  it('hatırlatma ayarı boşsa yalnız geçen uyarılır', () => {
    expect(warning('2026-12-23', null)).toBeNull();
    expect(warning('2026-12-01', null)).toBe('Teslim günü geçti');
  });
});

describe('supplyDetailText', () => {
  it('boş parça yazılmaz; ikisi de boşsa null', () => {
    expect(supplyDetailText('180 × 210', '—')).toBe('180 × 210');
    expect(supplyDetailText('—', '2 adet')).toBe('2 adet');
    expect(supplyDetailText('180 × 210', '4,50 mt')).toBe('180 × 210 · 4,50 mt');
    expect(supplyDetailText('—', '—')).toBeNull();
  });
});

describe('supplyOrdersByDay', () => {
  it('marka başına tek satır, İstanbul günüyle; mağazaya gelen de sayılır, edilmeyen ve iptal iş sayılmaz', () => {
    const late = '2026-12-20T22:30:00.000Z'; // İstanbul'da 21 Aralık 01:30
    const ordered = (id: string, fabricId: string, status: SupplyStatus) => tul(id, fabricId, status, { supplyOrderedAt: late });
    const result = supplyOrdersByDay(input([
      order('a', 1, [ordered('l1', 'f1', 'ordered'), ordered('l2', 'f1', 'in_shop'), ordered('l3', 'f2', 'in_production')]),
      order('b', 2, [ordered('l4', 'f1', 'not_ordered'), tul('l5', 'f1', 'ordered')]),
      order('c', 3, [ordered('l6', 'f1', 'ordered')], { cancelledAt: at }),
    ]));
    expect(Object.keys(result)).toEqual(['2026-12-21']);
    expect(result['2026-12-21'].map(({ name, count }) => [name, count])).toEqual([['Çınar', 1], ['Şahin', 2]]);
  });
});
