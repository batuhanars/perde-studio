import { REFERENCE_WINDOW_BOX_DP as BOX } from '../drawing/windowBox';
import type { LayerEditCatalog } from './layerEdits';
import { setLayerIncludedInRooms } from './layerEdits';
import type { Order } from './order';
import { orderMissingRows } from './orderMissing';
import { orderWarningText } from './orderSummary';
import { addNamedRoom } from './quickMeasure';
import { addQuickProduct } from './quickProducts';
import type { Room } from './types';

const catalog = { fabrics: [], productVariants: [], pleatTypes: [], settings: {} } as unknown as LayerEditCatalog;

function orderOf(rooms: Room[], items: unknown[] = []): Order {
  return {
    rooms,
    items,
    payments: [],
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    deposit: null,
  } as unknown as Order;
}
const salon = () => addNamedRoom([], 'Salon', BOX)!;
const add = (rooms: Room[], key: string) => addQuickProduct(rooms, rooms[0].windows[0].id, key, catalog);

describe('orderMissingRows', () => {
  it('eksiğin yerini söyler; sayılar uyarı metniyle aynıdır', () => {
    const tul = add(salon().rooms, 'tul');
    const { rooms } = add(tul.rooms, 'tul_stor');
    const order = orderOf(rooms, [{ id: 'i', name: 'Ray', quantity: 1, unit: 'adet', unitPrice: null }]);
    const rows = orderMissingRows(order);
    expect(rows.map((row) => row.label)).toEqual([null, 'Tül', 'Tül Stor 1', 'Ray']);
    expect(rows[1]).toMatchObject({ place: { roomName: 'Salon', windowNumber: 1 }, layerId: tul.layerId, sizes: 0, prices: 1 });
    expect(rows[3].place).toBeNull();
    const total = (key: 'sizes' | 'prices') => rows.reduce((sum, row) => sum + row[key], 0);
    expect(orderWarningText(order)).toBe(`${total('sizes')} ölçü eksik · ${total('prices')} satırın fiyatı eksik`);
  });
  it('siparişe dahil olmayan ürün sayılmaz', () => {
    const { rooms, layerId } = add(salon().rooms, 'stor');
    const out = setLayerIncludedInRooms(rooms, rooms[0].windows[0].id, layerId!, false);
    expect(orderMissingRows(orderOf(out)).map((row) => row.label)).toEqual([null]);
  });
  it('boş işte satır yok', () => {
    expect(orderMissingRows(orderOf([]))).toEqual([]);
  });
});
