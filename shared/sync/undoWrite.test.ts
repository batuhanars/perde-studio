import { newOrder, type Order } from '../domain/order';
import { createWindow } from '../domain/window';
import { removeWindowFromRooms } from '../domain/structureEdits';
import { withUpdatedRooms } from '../domain/roomTree';
import { setWindowHeightInRooms } from '../domain/windowEdits';
import { addTulInRooms } from '../domain/layerEdits';
import { recordStep, redoStep, undoStep, withRoomSnapshot, type HistoryByRoom } from '../domain/editHistory';
import { orderChangeRows } from './orderRowsDiff';
import { buildPushPayloadFromRows, type LocalRowEntry } from './pushPayload';
import { createWriteQueue } from './writeQueue';

// Web D7e: geri al otomatik kayıtla; silmeyi geri al aynı kimliklerle `deleted = false` yazar.

function orderWithTulWindow(): { order: Order; windowId: string } {
  const base = newOrder({ id: 'order-1', customerId: 'customer-1', number: 1, orderDate: '2026-12-20' });
  const win = createWindow([]);
  const rooms = addTulInRooms([{ id: 'room-1', sortIndex: 0, name: 'Salon', windows: [win] }], win.id);
  return { order: { ...base, rooms }, windowId: win.id };
}

const snap = (order: Order) => ({ room: order.rooms[0], selectedWindowId: order.rooms[0].windows[0]?.id ?? null });

describe('silmeyi geri al', () => {
  it('silinen pencere ve çocukları aynı kimlikle, deleted=false olarak geri yazılır', () => {
    const { order, windowId } = orderWithTulWindow();
    const deleted = withUpdatedRooms(order, (rooms) => removeWindowFromRooms(rooms, windowId));
    const history: HistoryByRoom = recordStep({}, 'room-1', snap(order), deleted.rooms[0]);
    const undone = undoStep(history, 'room-1', snap(deleted))!;
    const restored = withRoomSnapshot(deleted, undone.restore.room);

    const tombstones = orderChangeRows(order, deleted);
    const revived = orderChangeRows(deleted, restored);
    expect(tombstones.length).toBeGreaterThan(2); // pencere + parçalar + perde katmanı
    expect(tombstones.every((row) => row.deleted === 1)).toBe(true);
    // Yeni kimlik yok: dirilen satırların kimliği silinenlerle birebir aynı.
    const key = (row: LocalRowEntry) => `${row.table}:${row.id}`;
    expect(revived.map(key).sort()).toEqual(tombstones.map(key).sort());
    expect(revived.every((row) => row.before === undefined && !row.deleted)).toBe(true);

    const built = buildPushPayloadFromRows(revived);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const sent = Object.values(built.payload.tables).flat();
    expect(sent).toHaveLength(revived.length);
    expect(sent.every((row) => row.deleted === false)).toBe(true);
    // Geri alınmış hâl, silmeden önceki siparişle farksız.
    expect(orderChangeRows(order, restored)).toEqual([]);
  });

  it('ileri al pencereyi yeniden siler', () => {
    const { order, windowId } = orderWithTulWindow();
    const deleted = withUpdatedRooms(order, (rooms) => removeWindowFromRooms(rooms, windowId));
    let history: HistoryByRoom = recordStep({}, 'room-1', snap(order), deleted.rooms[0]);
    history = undoStep(history, 'room-1', snap(deleted))!.history;
    const redone = redoStep(history, 'room-1', snap(order))!;
    expect(withRoomSnapshot(order, redone.restore.room).rooms[0].windows).toHaveLength(0);
  });

  it('silinmiş oda geri al ile dirilmez', () => {
    const { order } = orderWithTulWindow();
    expect(withRoomSnapshot({ ...order, rooms: [] }, order.rooms[0]).rooms).toEqual([]);
  });
});

describe('geri al yazma kuyruğunda', () => {
  it('geri alınan değişiklik de otomatik yazılır; başarısız yazmada taslağa girer, Tekrar Dene sonuncuyu yazar', async () => {
    const { order, windowId } = orderWithTulWindow();
    const calls: LocalRowEntry[][] = [];
    let failNext = false;
    const queue = createWriteQueue(order, async (rows) => {
      if (failNext) throw new Error('ağ');
      calls.push(rows);
    });

    const edited = withUpdatedRooms(order, (rooms) => setWindowHeightInRooms(rooms, windowId, 'left', 210));
    let history = recordStep({}, 'room-1', snap(order), edited.rooms[0]);
    queue.edit(edited);
    await queue.flush();
    expect(calls).toHaveLength(1);

    const undone = undoStep(history, 'room-1', snap(edited))!;
    history = undone.history;
    queue.edit(withRoomSnapshot(queue.draft, undone.restore.room));
    await queue.flush();
    expect(calls).toHaveLength(2);
    expect(queue.lastSaved.rooms[0].windows[0].leftHeight).toBe(order.rooms[0].windows[0].leftHeight);
    expect(queue.state()).toMatchObject({ status: 'saved', dirty: false });

    // Kuyruk failed iken ileri al taslağa girer; Tekrar Dene sonuncuyu yazar.
    failNext = true;
    queue.edit(withUpdatedRooms(queue.draft, (rooms) => setWindowHeightInRooms(rooms, windowId, 'left', 5)));
    await queue.flush();
    expect(queue.state().status).toBe('failed');
    const redone = redoStep(history, 'room-1', snap(queue.draft))!;
    queue.edit(withRoomSnapshot(queue.draft, redone.restore.room));
    expect(queue.draft.rooms[0].windows[0].leftHeight).toBe(210);
    failNext = false;
    expect(await queue.retry()).toBe(true);
    expect(queue.lastSaved.rooms[0].windows[0].leftHeight).toBe(210);
  });
});
