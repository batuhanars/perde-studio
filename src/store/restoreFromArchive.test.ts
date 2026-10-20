import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { restoreFromFile, writeBackupFile } from '../persistence/backup';
import { loadAll } from '../persistence/loadAll';
import { migrate } from '../persistence/migrations';
import { resetPersistenceForTests, startPersistence } from '../persistence/startPersistence';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { archiveCustomer } from './archiveCustomer';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';
import { unarchiveCustomer, unarchiveOrder } from './restoreFromArchive';

jest.mock('../persistence/expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
}));

const cs = () => useCustomerStore.getState();
const ms = () => useMeasurementStore.getState();
const PERSON = { phone: '1', address: 'x' };
const T0 = new Date('2026-09-01T10:00:00.000Z');
const T1 = new Date('2026-10-09T10:00:00.000Z');
const LOCK = '2026-10-01T00:00:00.000Z';
const orderOf = (id: string) => ms().orders.find((o) => o.id === id)!;

beforeEach(() => {
  resetPersistenceForTests();
  useCustomerStore.setState({ customers: [] });
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
  });
});
afterAll(() => resetPersistenceForTests());

describe('unarchiveCustomer (A-f)', () => {
  it('müşteri + aynı damgalı siparişler çıkar; farklı damgalı sipariş arşivde kalır', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const early = ms().createOrder(id);
    const a = ms().createOrder(id);
    const b = ms().createOrder(id);
    ms().archiveOrders([early], T0.toISOString());
    archiveCustomer(id, T1);

    expect(unarchiveCustomer(id)).toBe(true);

    expect(cs().customers[0].archivedAt).toBeNull();
    expect(orderOf(a).archivedAt).toBeNull();
    expect(orderOf(b).archivedAt).toBeNull();
    expect(orderOf(early).archivedAt).toBe(T0.toISOString());
  });

  it('kilit ve numara korunur; başka müşteriye dokunmaz; olmayan müşteri false', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const other = cs().addCustomer({ name: 'Bora', ...PERSON })!;
    const locked = ms().createOrder(id);
    ms().createOrder(other);
    ms().lockOrder(locked, LOCK);
    archiveCustomer(id, T1);
    archiveCustomer(other, T0);

    unarchiveCustomer(id);

    expect(orderOf(locked).lockedAt).toBe(LOCK);
    expect(orderOf(locked).number).toBe(1);
    expect(cs().customers.find((c) => c.id === other)!.archivedAt).toBe(T0.toISOString());
    expect(unarchiveCustomer('yok')).toBe(false);
  });

  it('aktif müşteri: true, no-op (referans korunur)', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    ms().createOrder(id);
    const before = { customers: cs().customers, orders: ms().orders };
    expect(unarchiveCustomer(id)).toBe(true);
    expect(cs().customers).toBe(before.customers);
    expect(ms().orders).toBe(before.orders);
  });
});

describe('unarchiveOrder (A-f)', () => {
  it('aktif müşterinin arşivli siparişi: yalnız sipariş çıkar', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const o = ms().createOrder(id);
    ms().createOrder(id);
    ms().archiveOrders([o], T1.toISOString());
    expect(unarchiveOrder(o)).toBe(true);
    expect(orderOf(o).archivedAt).toBeNull();
  });

  it('arşivli müşterinin siparişi: müşteri de çıkar, diğer siparişler arşivde kalır', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const a = ms().createOrder(id);
    const b = ms().createOrder(id);
    archiveCustomer(id, T1);

    unarchiveOrder(a);

    expect(cs().customers[0].archivedAt).toBeNull();
    expect(orderOf(a).archivedAt).toBeNull();
    expect(orderOf(b).archivedAt).toBe(T1.toISOString());
    expect(unarchiveOrder('yok')).toBe(false);
  });

  it('kilitli sipariş kilitli geri gelir', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const o = ms().createOrder(id);
    ms().lockOrder(o, LOCK);
    ms().archiveOrders([o], T1.toISOString());
    unarchiveOrder(o);
    expect(orderOf(o).lockedAt).toBe(LOCK);
  });
});

describe('kalıcılık ve yedek (A-f)', () => {
  type Row = { archived_at: string | null };

  it('DB archived_at NULL olur; yeniden yükleme ve yedek gidiş-dönüşü aynı durumu verir', () => {
    const db = openNodeDb();
    migrate(db);
    startPersistence({ openDb: () => db });

    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const a = ms().createOrder(id);
    ms().createOrder(id);
    ms().lockOrder(a, LOCK);
    archiveCustomer(id, T1);
    unarchiveCustomer(id);

    expect(db.all<Row>('SELECT archived_at FROM customers')).toEqual([{ archived_at: null }]);
    expect(db.all<Row>('SELECT archived_at FROM orders')).toEqual([{ archived_at: null }, { archived_at: null }]);
    const reloaded = loadAll(db);
    expect(reloaded.customers).toStrictEqual(cs().customers);
    expect(reloaded.orders).toStrictEqual(ms().orders);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-arsiv-'));
    try {
      const backupPath = path.join(tmp, 'yedek.db');
      writeBackupFile(db, backupPath, T1.toISOString());
      const target = openNodeDb(path.join(tmp, 'hedef.db'));
      migrate(target);
      restoreFromFile(target, backupPath, T1.toISOString());
      expect(loadAll(target)).toStrictEqual(loadAll(db));
      expect(loadAll(target).orders.find((o) => o.id === a)!.lockedAt).toBe(LOCK);
      target.close();
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
