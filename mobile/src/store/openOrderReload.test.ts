import { applyPulledRows } from '../persistence/applyRowOps';
import type { Db, SqlValue } from '@shared/persistence/db';
import { migrate } from '../persistence/migrations';
import { getAppDb, reloadFromDb, resetPersistenceForTests, startPersistence } from '../persistence/startPersistence';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

// Senkron K5-4 (contract §4.3): açık ölçü ekranı varken arka planda çekme uygulanırsa ne olur.

jest.mock('../persistence/expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  return db;
}

const NOW = '2026-12-04T10:00:00.000Z';

/** Açık sipariş A (oda + pencere + geri-al geçmişi + açık not düzenlemesi) ve başka sipariş B. */
function setup() {
  startPersistence({ openDb: freshDb });
  const customerId = useCustomerStore.getState().addCustomer({ name: 'Deneme', phone: '0500', address: 'Adres' }) as string;
  const store = useMeasurementStore.getState();
  const orderA = store.createOrder(customerId);
  const orderB = store.createOrder(customerId);
  store.selectOrder(orderA);
  const roomId = store.addRoom() as string;
  store.addWindow(100);
  const state = useMeasurementStore.getState();
  const windowId = state.rooms.find((room) => room.id === roomId)?.windows[0]?.id ?? null;
  useMeasurementStore.setState({ selectedWindowId: windowId, editingNote: windowId === null ? null : { windowId, target: { kind: 'window' } as never } });
  return { orderA, orderB, roomId, windowId };
}

/** Sunucudan B'nin notu değişmiş gibi: yerel satır temiz (bekleyen yok), çekme uygulanır. */
function pullRemoteNote(orderId: string, note: string): Set<string> {
  const db = getAppDb();
  db.run('UPDATE orders SET sync_pending = 0, sync_changed_at = NULL WHERE id = ?', [orderId]);
  const row = db.all<Record<string, SqlValue>>('SELECT * FROM orders WHERE id = ?', [orderId])[0];
  const touched = new Set<string>();
  const changed = applyPulledRows(db, { orders: [{ row: { ...row, note } as never, deleted: false }] }, NOW, touched);
  expect(changed).toBe(1);
  return touched;
}

afterEach(() => {
  resetPersistenceForTests();
});

describe('açık ölçü ekranı + arka plan çekmesi (K5-4)', () => {
  it('başka siparişin satırı çekilince: açık siparişin seçimi, geri-al yığını ve açık düzenleme bozulmaz', () => {
    const { orderA, orderB, roomId, windowId } = setup();
    const before = useMeasurementStore.getState();
    expect(before.historyByRoom[roomId]?.past.length).toBeGreaterThan(0);
    expect(windowId).not.toBeNull();
    const openOrderObject = before.orders.find((order) => order.id === orderA);

    const touched = pullRemoteNote(orderB, 'Uzaktan not');
    expect([...touched]).toEqual([orderB]);
    reloadFromDb({ changedOrderIds: touched });

    const after = useMeasurementStore.getState();
    expect(after.selectedOrderId).toBe(orderA);
    expect(after.selectedRoomId).toBe(roomId);
    expect(after.selectedWindowId).toBe(windowId);
    expect(after.historyByRoom).toBe(before.historyByRoom); // geri-al yığını aynı nesne
    expect(after.editingNote).toBe(before.editingNote);
    expect(after.orders.find((order) => order.id === orderA)).toBe(openOrderObject); // açık siparişin nesnesi korunur
    expect(after.rooms).toBe(before.rooms);
    // çekilen satır öbür siparişe uygulanmış
    expect(after.orders.find((order) => order.id === orderB)?.note).toBe('Uzaktan not');
    // geri al hâlâ çalışır
    useMeasurementStore.getState().undo();
    expect(useMeasurementStore.getState().historyByRoom[roomId]?.future.length).toBe(1);
  });

  it('korunan açık sipariş yeniden yazım doğurmaz (kalıcılık farkı satır düzeyinde: sync_pending işaretlenmez)', () => {
    const { orderA, orderB } = setup();
    const db = getAppDb();
    db.run('UPDATE orders SET sync_pending = 0, sync_changed_at = NULL', []);
    db.run('UPDATE rooms SET sync_pending = 0, sync_changed_at = NULL', []);
    db.run('UPDATE windows SET sync_pending = 0, sync_changed_at = NULL', []);
    const touched = pullRemoteNote(orderB, 'x');
    reloadFromDb({ changedOrderIds: touched });
    // sonraki bir yazım (başka siparişte) açık siparişin satırlarını işaretlememeli
    useMeasurementStore.getState().renameRoom(useMeasurementStore.getState().selectedRoomId as string, 'Salon');
    const pendingOrders = db.all<{ id: string }>('SELECT id FROM orders WHERE sync_pending = 1').map((row) => row.id);
    expect(pendingOrders).not.toContain(orderB);
    expect(db.all<{ n: number }>('SELECT COUNT(*) AS n FROM windows WHERE sync_pending = 1')[0].n).toBe(0);
    expect(orderA).toBeDefined();
  });

  it('GÖZLEM: AYNI siparişin satırı uzaktan değişirse bugünkü davranış tam sıfırlama (seçim, geçmiş, düzenleme gider)', () => {
    const { orderA } = setup();
    const touched = pullRemoteNote(orderA, 'Uzaktan not');
    expect([...touched]).toEqual([orderA]);
    reloadFromDb({ changedOrderIds: touched });
    const after = useMeasurementStore.getState();
    expect(after.selectedOrderId).toBeNull();
    expect(after.selectedRoomId).toBeNull();
    expect(after.historyByRoom).toEqual({});
    expect(after.editingNote).toBeNull();
    expect(after.orders.find((order) => order.id === orderA)?.note).toBe('Uzaktan not'); // veri yine de geldi
  });

  it('yedekten geri yükleme (changedOrderIds verilmez): her zaman tam sıfırlama', () => {
    setup();
    reloadFromDb();
    expect(useMeasurementStore.getState().selectedOrderId).toBeNull();
  });
});
