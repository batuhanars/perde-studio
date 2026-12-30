import { flattenOrder, rowToItem, sameLocalRow, type TableRowEntry } from '../persistence/rows';
import type { Order } from '../domain/order';
import { withSupplyStatus } from '../domain/orderMoney';
import { carrySupplyStatuses } from '../domain/supplyStatus';
import type { ProductLayer, Room } from '../domain/types';
import { fromCloud, toCloud, type LocalRow } from './mapping';
import { orderChangeRows } from './orderRowsDiff';
import { buildPushPayloadFromRows } from './pushPayload';

// Ürün Takibi UT1: `supply_ordered_at` yalnız sunucudan okunur.

const DATE = '2026-12-20T09:00:00.000Z';
const order: Order = {
  id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: DATE, deliveryDate: null, modelNo: null, note: null, archivedAt: null,
  discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: null, depositMethod: null,
  payments: [], lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, rooms: [],
  items: [{ id: 'i1', name: 'Korniş', quantity: 1, unit: 'adet', unitPrice: null, supplyStatus: 'ordered', supplyOrderedAt: DATE }],
};
const withDate = (value: string | null): Order => ({ ...order, items: [{ ...order.items[0], supplyOrderedAt: value }] });
const itemRow = (value: Order): TableRowEntry => {
  const rows: TableRowEntry[] = [];
  flattenOrder(value, rows);
  return rows.find((entry) => entry.table === 'order_items')!;
};

describe('supply_ordered_at', () => {
  it('push satırına girmez (tam satır ve silinmiş)', () => {
    for (const deleted of [0, 1] as const) {
      const result = toCloud('order_items', { ...itemRow(order).row, deleted } as unknown as LocalRow);
      expect(result.ok && result.entries[0].row).not.toHaveProperty('supply_ordered_at');
    }
  });

  it('geri al / ileri al tarihi geçmişten döndürmez', () => {
    const room = (supplyOrderedAt: string | null, width: number): Room => ({
      id: 'r', sortIndex: 0, name: 'Salon',
      windows: [{ id: 'w', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, canvasPosition: { x: 0, y: 0 }, note: null, productLayers: [{ id: 'l', width, supplyStatus: 'ordered', supplyOrderedAt, addons: [] } as unknown as ProductLayer] }],
    });
    const restored = carrySupplyStatuses(room(null, 100), room(DATE, 200)).windows[0].productLayers[0];
    expect(restored.supplyOrderedAt).toBe(DATE);
    expect(restored.width).toBe(100);
  });

  it('yalnız tarih değiştiyse fark yoktur', () => {
    expect(orderChangeRows(order, withDate(null))).toEqual([]);
    expect(sameLocalRow(itemRow(order).row, itemRow(withDate(null)).row)).toBe(true);
    const built = buildPushPayloadFromRows(orderChangeRows(order, withSupplyStatus(order, { kind: 'item', itemId: 'i1' }, 'in_shop')));
    expect(built.ok && built.payload.tables.order_items).toEqual([{ id: 'i1', supply_status: 'in_shop' }]);
  });

  it('çekmede okunur ve ISO biçimine gelir; bilinmeyen sütun yok sayılır (eski tablet de yeni sütunu böyle atlar)', () => {
    const pulled = fromCloud({
      cursor: '1',
      company_settings: null,
      tables: { order_items: [{ id: 'i1', order_id: 'o1', sort_index: 0, name: 'K', quantity: 1, unit: 'adet', supply_status: 'ordered', supply_ordered_at: '2026-12-20T09:00:00.123456+00:00', gelecek_sutun: 'x' }] },
    });
    const row = pulled.order_items![0].row as Parameters<typeof rowToItem>[0];
    expect(row).not.toHaveProperty('gelecek_sutun');
    expect(rowToItem(row).supplyOrderedAt).toBe('2026-12-20T09:00:00.123Z');
  });
});
