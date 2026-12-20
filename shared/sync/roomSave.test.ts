import { newOrder, type Order } from '../domain/order';
import { createWindow } from '../domain/window';
import { withUpdatedRooms } from '../domain/roomTree';
import { removeWindowFromRooms } from '../domain/structureEdits';
import { setWindowHeightInRooms } from '../domain/windowEdits';
import { createWriteQueue } from './writeQueue';
import { orderChangeRows } from './orderRowsDiff';
import { dirtyRoomIds, withRoom, withRoomFromDraft } from './roomSave';

function twoRooms(): { order: Order; w1: string; w2: string } {
  const base = newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: '2026-12-20' });
  const win1 = createWindow([]);
  const win2 = createWindow([]);
  return {
    order: {
      ...base,
      rooms: [
        { id: 'r1', sortIndex: 0, name: 'Salon', windows: [win1] },
        { id: 'r2', sortIndex: 1, name: 'Yatak', windows: [win2] },
      ],
    },
    w1: win1.id,
    w2: win2.id,
  };
}

// Web D7a: oda bazlı kayıt farkı.
describe('withRoomFromDraft', () => {
  it('yalnız seçili odanın satırlarını içerir', () => {
    const { order, w1, w2 } = twoRooms();
    let draft = withUpdatedRooms(order, (rooms) => setWindowHeightInRooms(rooms, w1, 'left', 200));
    draft = withUpdatedRooms(draft, (rooms) => setWindowHeightInRooms(rooms, w2, 'left', 100));
    const target = withRoomFromDraft(order, draft, 'r1');
    const rows = orderChangeRows(order, target);
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(w1);
    expect(target.rooms[1]).toBe(order.rooms[1]);
  });

  it('değişiklik yoksa aynı siparişi döner', () => {
    const { order } = twoRooms();
    expect(withRoomFromDraft(order, order, 'r1')).toBe(order);
  });

  it('taslakta eklenen oda eklenir, taslakta silinen oda çıkarılır', () => {
    const { order } = twoRooms();
    const added = { ...order, rooms: [...order.rooms, { id: 'r3', sortIndex: 2, name: 'Mutfak', windows: [] }] };
    expect(withRoomFromDraft(order, added, 'r3').rooms.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    const removed = { ...order, rooms: order.rooms.filter((r) => r.id !== 'r2') };
    expect(withRoomFromDraft(order, removed, 'r2').rooms.map((r) => r.id)).toEqual(['r1']);
  });

  it('pencere sil → geri al → kaydet: fark boş', () => {
    const { order, w1 } = twoRooms();
    const deleted = withUpdatedRooms(order, (rooms) => removeWindowFromRooms(rooms, w1));
    expect(orderChangeRows(order, withRoomFromDraft(order, deleted, 'r1')).length).toBeGreaterThan(0);
    // geri al: oda eski referansa döner
    const restored = { ...deleted, rooms: deleted.rooms.map((r) => (r.id === 'r1' ? order.rooms[0] : r)) };
    expect(orderChangeRows(order, withRoomFromDraft(order, restored, 'r1'))).toEqual([]);
  });

  it('pencere sil → kaydet: silme tombstone olarak yazılır', async () => {
    const { order, w1 } = twoRooms();
    const deleted = withUpdatedRooms(order, (rooms) => removeWindowFromRooms(rooms, w1));
    const writes: unknown[] = [];
    const queue = createWriteQueue(order, async (rows) => void writes.push(rows), () => undefined, {
      autoWrite: false,
    });
    queue.edit(deleted);
    expect(writes).toHaveLength(0); // kaydetmeden sunucuya gitmez
    await queue.save(withRoomFromDraft(queue.lastSaved, queue.draft, 'r1'));
    expect(writes).toHaveLength(1);
    expect(queue.state().dirty).toBe(false);
  });
});

describe('dirtyRoomIds / withRoom', () => {
  it('yalnız yazılacak farkı olan odayı kirli sayar; eski değere dönen oda temiz', () => {
    const { order, w1 } = twoRooms();
    expect(dirtyRoomIds(order, order)).toEqual([]);
    const edited = withUpdatedRooms(order, (rooms) => setWindowHeightInRooms(rooms, w1, 'left', 200));
    expect(dirtyRoomIds(order, edited)).toEqual(['r1']);
    const back = withUpdatedRooms(edited, (rooms) => setWindowHeightInRooms(rooms, w1, 'left', null));
    expect(dirtyRoomIds(order, back)).toEqual([]);
  });

  it('withRoom odayı değiştirir ya da ekler', () => {
    const { order } = twoRooms();
    const renamed = { ...order.rooms[0], name: 'Yeni' };
    expect(withRoom(order, renamed).rooms[0].name).toBe('Yeni');
    expect(withRoom(order, { ...renamed, id: 'r9' }).rooms).toHaveLength(3);
  });
});
