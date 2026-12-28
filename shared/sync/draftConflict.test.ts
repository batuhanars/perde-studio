import { defaultShopSettings } from '../domain/catalog';
import { newOrder, type Order } from '../domain/order';
import { addNamedRoom } from '../domain/quickMeasure';
import { removeWindowFromRooms } from '../domain/structureEdits';
import { setSegmentWidthInRooms, setWindowHeightInRooms } from '../domain/windowEdits';
import { REFERENCE_WINDOW_BOX_DP } from '../drawing/windowBox';
import { draftConflicts } from './draftConflict';

const catalog = { pleatTypes: [], settings: defaultShopSettings() };
const base: Order = {
  ...newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: '2026-12-28' }),
  rooms: addNamedRoom([], 'Salon', REFERENCE_WINDOW_BOX_DP)!.rooms,
};
const win = base.rooms[0].windows[0];
const width = (order: Order, index: number, value: number): Order => ({
  ...order,
  rooms: setSegmentWidthInRooms(order.rooms, win.id, win.widthSegments[index].id, value, catalog),
});

describe('draftConflicts', () => {
  it('sunucu değişmediyse ya da başka satır değiştiyse çakışma yok', () => {
    expect(draftConflicts(base, width(base, 0, 30), base)).toBe(false);
    expect(draftConflicts(base, width(base, 0, 30), width(base, 1, 120))).toBe(false);
  });
  it('aynı satır farklı değere yazıldıysa çakışma', () => {
    expect(draftConflicts(base, width(base, 0, 30), width(base, 0, 35))).toBe(true);
  });
  it('sunucu taslağın değerini zaten taşıyorsa çakışma yok', () => {
    expect(draftConflicts(base, width(base, 0, 30), width(base, 0, 30))).toBe(false);
  });
  it('taslağın ölçü yazdığı pencere sunucuda silindiyse çakışma', () => {
    const removed = { ...base, rooms: removeWindowFromRooms(base.rooms, win.id) };
    expect(draftConflicts(base, { ...base, rooms: setWindowHeightInRooms(base.rooms, win.id, 'left', 260) }, removed)).toBe(true);
    expect(draftConflicts(base, width(base, 0, 30), removed)).toBe(true);
  });
});
