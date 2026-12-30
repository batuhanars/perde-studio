import type { Order } from './order';
import { applySupplyMarks, planSupplyMarks, planSupplyUndo, type SupplyMark, type SupplyMarkTarget } from './supplyMarking';
import { supplyTracking } from './supplyTracking';
import type { SupplyStatus } from './supplyStatus';
import type { LayerAddon, ProductLayer } from './types';

// UT1b: tür farkı kalemi ana katmanıyla hareket eder.

const at = '2026-01-01T00:00:00.000Z';
const addon = (id: string, supplyStatus: SupplyStatus, source: LayerAddon['source'] = 'variant'): LayerAddon =>
  ({ id, name: 'Ahşap 25 mm', unit: 'm2', quantity: 1, unitPrice: 100, source, supplyStatus, supplyOrderedAt: null });
const layer = (id: string, supplyStatus: SupplyStatus, addons: LayerAddon[] = []): ProductLayer =>
  ({
    id, type: 'tul', included: true, supplyStatus, supplyOrderedAt: null, addons, options: { color: null, gather: null }, width: 100, height: 100,
    pricing: { fabricId: null, variantId: null, pleatTypeId: null, quantity: 1, quantityManual: false, unitPrice: null }, note: null,
  }) as ProductLayer;
const order = (id: string, layers: ProductLayer[], extra: Partial<Order> = {}): Order => ({
  id, customerId: 'c1', number: 1, status: 'measuring', orderDate: at, deliveryDate: null, modelNo: null, note: null, archivedAt: null,
  discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: null, depositMethod: null,
  payments: [], lockedAt: at, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [],
  rooms: [{ id: `r-${id}`, sortIndex: 0, name: 'Salon', windows: [{ id: `w-${id}`, sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null }] }],
  ...extra,
});

const onLayer = (orderId: string, layerId: string): SupplyMarkTarget => ({ orderId, target: { kind: 'layer', layerId } });
const apply = (orders: Order[], marks: SupplyMark[]) => orders.map((value) => applySupplyMarks(value, marks));
const statuses = (value: Order) => value.rooms[0].windows[0].productLayers.flatMap((entry) => [[entry.id, entry.supplyStatus], ...entry.addons.map((a) => [a.id, a.supplyStatus])]);
const tracked = (orders: Order[], includeOpenUnordered = false) =>
  supplyTracking({
    orders, customers: [{ id: 'c1', name: 'Ayşe', archivedAt: null }], fabrics: [], pleatTypes: [], variants: [], brands: [],
    reminderDays: null, today: '2026-12-23', includeOpenUnordered,
  });
const rowKeys = (result: ReturnType<typeof tracked>) => result.groups.flatMap((group) => group.rows.map((row) => row.key));

describe('listede tür farkı kalemi', () => {
  it('ana katman listedeyken satır olmaz ve sayılmaz; diğer ek kalemler satırdır', () => {
    const result = tracked([order('a', [layer('l1', 'ordered', [addon('v1', 'ordered'), addon('m1', 'ordered', 'manual')])])]);
    expect(rowKeys(result)).toEqual(['l1', 'm1']);
    expect(result.total).toBe(2);
  });

  it('ana katman mağazada, kalem değilse satır olur; ikisi de mağazadaysa olmaz', () => {
    expect(rowKeys(tracked([order('a', [layer('l1', 'in_shop', [addon('v1', 'ordered')])])]))).toEqual(['v1']);
    expect(rowKeys(tracked([order('a', [layer('l1', 'in_shop', [addon('v1', 'in_shop')])])]))).toEqual([]);
  });

  it('açık işte ana katman gizliyse kalem de gizlidir ve ayrıca sayılmaz; gösterilince de satır olmaz', () => {
    const orders = [order('a', [layer('l1', 'not_ordered', [addon('v1', 'not_ordered')]), layer('l2', 'not_ordered', [addon('v2', 'ordered')])], { lockedAt: null })];
    const hidden = tracked(orders);
    expect(rowKeys(hidden)).toEqual([]);
    expect(hidden.openUnorderedCount).toBe(2);
    expect(rowKeys(tracked(orders, true))).toEqual(['l1', 'l2']);
  });
});

describe('işaretleme ve Geri Al', () => {
  const orders = [
    order('a', [layer('l1', 'ordered', [addon('v1', 'ordered'), addon('m1', 'not_ordered', 'manual')])]),
    order('b', [layer('l2', 'in_production', [addon('v2', 'not_ordered')])]),
  ];

  it('tekli: katmanla kalemi geçer, elle eklenen kalem geçmez', () => {
    const marks = planSupplyMarks(orders, [onLayer('a', 'l1')], 'in_shop');
    expect(statuses(apply(orders, marks)[0])).toEqual([['l1', 'in_shop'], ['v1', 'in_shop'], ['m1', 'not_ordered']]);
    expect(statuses(apply(orders, marks)[1])).toEqual(statuses(orders[1]));
  });

  it('toplu: iki iş; Geri Al katmanları eski durumuna, kalemi katmanın eski durumuna döndürür', () => {
    const marks = planSupplyMarks(orders, [onLayer('a', 'l1'), onLayer('b', 'l2')], 'in_shop');
    const written = apply(orders, marks);
    expect(statuses(written[1])).toEqual([['l2', 'in_shop'], ['v2', 'in_shop']]);
    const undone = apply(written, planSupplyUndo(written, marks));
    expect(statuses(undone[0])).toEqual(statuses(orders[0]));
    expect(statuses(undone[1])).toEqual([['l2', 'in_production'], ['v2', 'in_production']]);
  });

  it('katman zaten hedef durumdaysa yalnız geride kalan kalem yazılır', () => {
    const marks = planSupplyMarks(orders, [onLayer('b', 'l2')], 'in_production');
    expect(marks.map((mark) => mark.target)).toEqual([{ kind: 'addon', layerId: 'l2', addonId: 'v2' }]);
    const written = apply(orders, marks);
    expect(statuses(apply(written, planSupplyUndo(written, marks))[1])).toEqual(statuses(orders[1]));
  });

  it('Geri Al: arada başkasının değiştirdiği katmana ve kalemine dokunmaz', () => {
    const marks = planSupplyMarks(orders, [onLayer('a', 'l1'), onLayer('b', 'l2')], 'in_shop');
    const written = apply(orders, marks);
    const meanwhile = [written[0], applySupplyMarks(written[1], [{ ...onLayer('b', 'l2'), row: 'l2', from: 'in_shop', to: 'ordered' }])];
    const undo = planSupplyUndo(meanwhile, marks);
    expect(undo.every((mark) => mark.orderId === 'a')).toBe(true);
    expect(statuses(apply(meanwhile, undo)[1])).toEqual([['l2', 'ordered'], ['v2', 'in_shop']]);
  });

  it('ana katman mağazadayken satır olan kalem tek başına işaretlenir ve geri alınır', () => {
    const own = [order('a', [layer('l1', 'in_shop', [addon('v1', 'ordered')])])];
    const marks = planSupplyMarks(own, [{ orderId: 'a', target: { kind: 'addon', layerId: 'l1', addonId: 'v1' } }], 'in_shop');
    const written = apply(own, marks);
    expect(statuses(written[0])).toEqual([['l1', 'in_shop'], ['v1', 'in_shop']]);
    expect(statuses(apply(written, planSupplyUndo(written, marks))[0])).toEqual(statuses(own[0]));
  });

  it('açık işte katman siparişi verilince kalemi de verilmiş olur; iptal işe yazılmaz', () => {
    const open = [order('a', [layer('l1', 'not_ordered', [addon('v1', 'not_ordered')])], { lockedAt: null })];
    expect(statuses(apply(open, planSupplyMarks(open, [onLayer('a', 'l1')], 'ordered'))[0])).toEqual([['l1', 'ordered'], ['v1', 'ordered']]);
    expect(planSupplyMarks([order('x', [layer('l', 'ordered')], { cancelledAt: at })], [onLayer('x', 'l')], 'in_shop')).toEqual([]);
  });
});
