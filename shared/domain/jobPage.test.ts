import { canCompleteJob, deliveryDaysLeft, documentsAvailable, hasJobContent, paidPercent, productSizeText } from './jobPage';
import { newOrder, type Order } from './order';
import { orderSummaryRows } from './orderSummary';
import { createMechanical } from './product';
import { addNamedRoom } from './quickMeasure';

const order = (patch: Partial<Order> = {}): Order => ({
  ...newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: '2026-12-01T09:00:00.000Z' }),
  ...patch,
});
const AT = '2026-12-02T09:00:00.000Z';

describe('işi tamamlama', () => {
  const rooms = addNamedRoom([], 'Salon', 300)!.rooms;

  it('açık, arşivsiz işte mümkün', () => {
    expect(canCompleteJob(order({ rooms }), false)).toBe(true);
  });

  it('tamamlanmış, iptal ya da arşivli işte ve arşivli müşteride mümkün değil', () => {
    expect(canCompleteJob(order({ rooms, lockedAt: AT }), false)).toBe(false);
    expect(canCompleteJob(order({ rooms, cancelledAt: AT }), false)).toBe(false);
    expect(canCompleteJob(order({ rooms, archivedAt: AT }), false)).toBe(false);
    expect(canCompleteJob(order({ rooms }), true)).toBe(false);
  });

  it('boş işin içeriği yok', () => {
    expect(hasJobContent(order())).toBe(false);
    expect(hasJobContent(order({ rooms }))).toBe(true);
  });
});

it('teklif ve föyler içeriği olan her işte açılır, iptal işte açılmaz', () => {
  const items = [{ id: 'i1' }] as Order['items'];
  expect(documentsAvailable(order())).toBe(false);
  expect(documentsAvailable(order({ items }))).toBe(true);
  expect(documentsAvailable(order({ items, cancelledAt: AT }))).toBe(false);
});

it('ödenen pay 0 ile 100 arasındadır; tutar yoksa çubuk yok', () => {
  expect(paidPercent({ grandTotal: 0, remaining: 0 })).toBeNull();
  expect(paidPercent({ grandTotal: 200, remaining: 150 })).toBe(25);
  expect(paidPercent({ grandTotal: 200, remaining: -50 })).toBe(100);
});

it('kalan gün yalnız açık işte ve teslim tarihi varken', () => {
  expect(deliveryDaysLeft(order({ deliveryDate: '2026-12-05' }), '2026-12-03')).toBe(2);
  expect(deliveryDaysLeft(order({ deliveryDate: '2026-12-01' }), '2026-12-03')).toBe(-2);
  expect(deliveryDaysLeft(order(), '2026-12-03')).toBeNull();
  expect(deliveryDaysLeft(order({ deliveryDate: '2026-12-05', lockedAt: AT, completedAt: AT }), '2026-12-03')).toBeNull();
  expect(deliveryDaysLeft(order({ deliveryDate: '2026-12-05', lockedAt: AT }), '2026-12-03')).toBe(2);
});

it('ürün ölçü metni sipariş föyüyle aynı; ürün yoksa çizgi', () => {
  const added = addNamedRoom([], 'Salon', 300)!;
  const rooms = added.rooms.map((room) => ({
    ...room,
    windows: room.windows.map((win) => ({
      ...win,
      leftHeight: 260,
      rightHeight: 260,
      widthSegments: win.widthSegments.map((segment) => ({ ...segment, width: 100 })),
      productLayers: [{ ...createMechanical('stor', win.widthSegments[0].id), width: 100, height: 260 }],
    })),
  }));
  const rows = orderSummaryRows(order({ rooms }), [], [], []);
  const sizeOf = productSizeText({ rooms });
  expect(sizeOf(rows[0].layers[0].base)).toContain('100');
  expect(sizeOf({ ...rows[0].layers[0].base, layerId: 'yok' })).toBe('—');
});
