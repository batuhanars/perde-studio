import { activeCustomers, filterCustomers } from '@shared/domain/customer';
import { activeOrders, mostRecentOrderDate } from '@shared/domain/order';
import { loadAll } from '../persistence/loadAll';
import { migrate } from '../persistence/migrations';
import { resetPersistenceForTests, startPersistence } from '../persistence/startPersistence';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { archiveCustomer } from './archiveCustomer';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

jest.mock('../persistence/expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
}));

const cs = () => useCustomerStore.getState();
const ms = () => useMeasurementStore.getState();
const PERSON = { phone: '1', address: 'x' };
const T1 = new Date('2026-10-09T10:00:00.000Z');

function resetStores() {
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
}

beforeEach(() => {
  resetPersistenceForTests();
  resetStores();
});
afterAll(() => resetPersistenceForTests());

describe('archiveCustomer', () => {
  it('müşteri ve aktif siparişlerine AYNI archivedAt yazılır; hiçbiri silinmez', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    ms().createOrder(id);
    ms().createOrder(id);

    expect(archiveCustomer(id, T1)).toBe(true);

    expect(cs().customers).toHaveLength(1);
    expect(cs().customers[0].archivedAt).toBe(T1.toISOString());
    expect(ms().orders).toHaveLength(2);
    expect(ms().orders.every((order) => order.archivedAt === T1.toISOString())).toBe(true);
  });

  it('zaten arşivli siparişin damgası değişmez', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const earlier = ms().createOrder(id);
    ms().createOrder(id);
    ms().archiveOrders([earlier], '2026-09-01T00:00:00.000Z');

    archiveCustomer(id, T1);

    const byId = Object.fromEntries(ms().orders.map((order) => [order.id, order.archivedAt]));
    expect(byId[earlier]).toBe('2026-09-01T00:00:00.000Z');
    expect(Object.values(byId).filter((at) => at === T1.toISOString())).toHaveLength(1);
  });

  it('başka müşterinin kayıtlarına dokunmaz', () => {
    const a = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const b = cs().addCustomer({ name: 'Bora', ...PERSON })!;
    ms().createOrder(a);
    ms().createOrder(b);

    archiveCustomer(a, T1);

    expect(cs().customers.find((c) => c.id === b)!.archivedAt).toBeNull();
    expect(ms().orders.find((o) => o.customerId === b)!.archivedAt).toBeNull();
  });

  it('olmayan müşteri için false döner, siparişlere dokunmaz', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    ms().createOrder(id);
    expect(archiveCustomer('yok', T1)).toBe(false);
    expect(ms().orders[0].archivedAt).toBeNull();
  });

  it('süzme: arşivli müşteri liste, arama ve "Bu ay"da yok; arşivli sipariş sayı ve son tarihte yok', () => {
    const a = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    cs().addCustomer({ name: 'Ayten', ...PERSON });
    const o1 = ms().createOrder(a);
    ms().createOrder(a);
    archiveCustomer(cs().addCustomer({ name: 'Arşivli Ali', ...PERSON })!, T1);

    const active = activeCustomers(cs().customers);
    expect(active.map((c) => c.name)).toEqual(['Ayşe', 'Ayten']);
    expect(filterCustomers(active, { query: 'ali', filter: 'all' })).toHaveLength(0);
    expect(filterCustomers(active, { query: '', filter: 'thisMonth' })).toHaveLength(2);

    ms().archiveOrders([o1], T1.toISOString());
    const remaining = activeOrders(ms().orders.filter((o) => o.customerId === a));
    expect(remaining).toHaveLength(1);
    expect(mostRecentOrderDate(remaining)).toBe(remaining[0].orderDate);
  });

  it('archiveOrders: bilinmeyen id yok sayılır, orders referansı korunur', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    ms().createOrder(id);
    const before = ms().orders;
    ms().archiveOrders(['yok'], T1.toISOString());
    expect(ms().orders).toBe(before);
  });

  it('createOrder arşivli siparişleri de sayar: numara tekrar kullanılmaz', () => {
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const first = ms().createOrder(id);
    const second = ms().createOrder(id);
    ms().archiveOrders([second], T1.toISOString());
    ms().archiveOrders([first], T1.toISOString());

    const third = ms().createOrder(id);
    expect(ms().orders.find((o) => o.id === third)!.number).toBe(3);

    archiveCustomer(id, T1);
    const other = cs().addCustomer({ name: 'Bora', ...PERSON })!;
    const fourth = ms().createOrder(other);
    expect(ms().orders.find((o) => o.id === fourth)!.number).toBe(4);
  });
});

describe('arşiv SQLite gidiş-dönüşü (K5)', () => {
  type ArchiveRow = { archived_at: string | null; deleted: number };

  it('archived_at yazılır, deleted = 0 kalır, yeniden yüklenince arşivli gelir', () => {
    const db = openNodeDb();
    migrate(db);
    startPersistence({ openDb: () => db });

    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    ms().createOrder(id);
    ms().createOrder(id);
    archiveCustomer(id, T1);

    expect(db.all<ArchiveRow>('SELECT archived_at, deleted FROM customers')).toEqual([
      { archived_at: T1.toISOString(), deleted: 0 },
    ]);
    expect(db.all<ArchiveRow>('SELECT archived_at, deleted FROM orders')).toEqual([
      { archived_at: T1.toISOString(), deleted: 0 },
      { archived_at: T1.toISOString(), deleted: 0 },
    ]);

    const reloaded = loadAll(db);
    expect(reloaded.customers).toStrictEqual(cs().customers);
    expect(reloaded.orders).toStrictEqual(ms().orders);
    expect(reloaded.customers[0].archivedAt).toBe(T1.toISOString());
  });

  it('tek sipariş arşivi de kalıcıdır', () => {
    const db = openNodeDb();
    migrate(db);
    startPersistence({ openDb: () => db });
    const id = cs().addCustomer({ name: 'Ayşe', ...PERSON })!;
    const orderId = ms().createOrder(id);
    ms().createOrder(id);
    ms().archiveOrders([orderId], T1.toISOString());

    expect(
      db.all<ArchiveRow>('SELECT archived_at, deleted FROM orders WHERE archived_at IS NOT NULL')
    ).toEqual([{ archived_at: T1.toISOString(), deleted: 0 }]);
  });
});
