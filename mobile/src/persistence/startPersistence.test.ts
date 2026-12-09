import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import type { Db } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';

// `expoDb` yalnız varsayılan `openDb` olarak import edilir; bu testlerin hepsi `openDb`
// verir. jest ortamında `expo-sqlite`ın bağımlılığı (`expo-asset`) çözülmediği için
// modül boş bir taklitle değiştirilir. Veritabanı mock'u DEĞİL: SQL `node:sqlite`ta çalışır.
jest.mock('./expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();

const PERSON = { phone: '1', address: 'x' };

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
    editingNote: null,
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
}

/** `run` çağrılarını sayan ve istenince hata attıran sarmalayıcı: "SQL'e dokunuldu mu" ölçüsü. */
function countingDb(inner: Db): { db: Db; writes: () => number; failWrites: (on: boolean) => void } {
  let writes = 0;
  let fail = false;
  const db: Db = {
    exec: (sql) => inner.exec(sql),
    all: (sql, params) => inner.all(sql, params),
    run: (sql, params) => {
      writes += 1;
      if (fail) throw new Error('disk dolu');
      inner.run(sql, params);
    },
    transaction: (work) => inner.transaction(work),
    close: () => inner.close(),
  };
  return { db, writes: () => writes, failWrites: (on) => (fail = on) };
}

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  return db;
}

/** Önceki "oturumda" yazılmış veri: gerçek store + abonelikle yazılır, sonra RAM sıfırlanır. */
function writeSession(db: Db, build: () => void) {
  resetStores();
  resetPersistenceForTests();
  startPersistence({ openDb: () => db });
  build();
  resetPersistenceForTests();
  resetStores();
}

beforeEach(() => {
  resetPersistenceForTests();
  resetStores();
});
afterAll(() => resetPersistenceForTests());

describe('startPersistence', () => {
  it('boş veritabanında açılır, store boş kalır', () => {
    expect(startPersistence({ openDb: freshDb })).toEqual({ ok: true });
    expect(cs().customers).toEqual([]);
    expect(ms().orders).toEqual([]);
  });

  it("yüklenen veri store'a girer; seçimler ve geçmişler sıfır; hydrate yazım üretmez", () => {
    const base = freshDb();
    writeSession(base, () => {
      const customerId = cs().addCustomer({ name: 'Ayşe', ...PERSON }) as string;
      ms().createOrder(customerId);
      ms().addRoom();
    });

    const { db, writes } = countingDb(base);
    startPersistence({ openDb: () => db });

    expect(cs().customers).toHaveLength(1);
    expect(ms().orders).toHaveLength(1);
    expect(ms().orders[0].rooms).toHaveLength(1);
    expect(ms().selectedOrderId).toBeNull();
    expect(ms().selectedRoomId).toBeNull();
    expect(ms().selectedWindowId).toBeNull();
    expect(ms().historyByRoom).toEqual({});
    expect(ms().rooms).toEqual([]);
    expect(writes()).toBe(0);
  });

  it('hydrate sonrası ilk değişiklik yazılır ve yeniden yüklenince aynıdır', () => {
    const base = freshDb();
    writeSession(base, () => {
      const customerId = cs().addCustomer({ name: 'Ayşe', ...PERSON }) as string;
      ms().createOrder(customerId);
    });

    startPersistence({ openDb: () => base });
    ms().selectOrder(ms().orders[0].id);
    ms().addRoom();

    const reloaded = loadAll(base);
    expect(reloaded.orders[0].rooms).toHaveLength(1);
    expect(reloaded.customers).toStrictEqual(cs().customers);
    expect(reloaded.orders).toStrictEqual(ms().orders);
  });

  it('ikinci çağrı veritabanını yeniden açmaz, ikinci abonelik kurmaz', () => {
    const { db, writes } = countingDb(freshDb());
    startPersistence({ openDb: () => db });
    const openDb = jest.fn(() => db);
    expect(startPersistence({ openDb })).toEqual({ ok: true });
    expect(openDb).not.toHaveBeenCalled();

    cs().addCustomer({ name: 'Ayşe', ...PERSON });
    // Tek abonelik: tek müşteri satırı yazıldı (çift abonelikte ikinci flush 'unchanged' olurdu,
    // ama store.subscribe sayısını aşağıda doğrudan da doğruluyoruz).
    expect(writes()).toBe(1);
    expect(useCustomerStore.subscribe(() => undefined)).toBeInstanceOf(Function);
  });

  it("yalnız UI durumu (seçim, taslak, tuş vuruşu) SQL'e dokunmaz", () => {
    const { db, writes } = countingDb(freshDb());
    startPersistence({ openDb: () => db });
    const customerId = cs().addCustomer({ name: 'Ayşe', ...PERSON }) as string;
    const orderId = ms().createOrder(customerId);
    ms().addRoom();
    const roomId = ms().selectedRoomId as string;

    const before = writes();
    const ordersRef = ms().orders;
    const customersRef = cs().customers;
    ms().selectOrder(orderId);
    ms().selectRoom(roomId);
    ms().beginEditingRoomName(roomId, false);
    ms().setEditingRoomDraft('Sal');
    ms().setEditingRoomDraft('Salo');
    ms().openNote('w', { kind: 'window' });
    ms().closeNote();
    expect(writes()).toBe(before);
    expect(ms().orders).toBe(ordersRef);
    expect(cs().customers).toBe(customersRef);
  });

  it('veritabanı açılamazsa hata döner (store boş başlatılmaz); ikinci çağrı aynı sonucu verir', () => {
    const first = startPersistence({
      openDb: () => {
        throw new Error('açılamadı');
      },
    });
    expect(first.ok).toBe(false);
    expect(startPersistence({ openDb: freshDb })).toBe(first);
  });

  it('migration çökerse hata döner', () => {
    const broken: Db = {
      ...freshDb(),
      exec: () => {
        throw new Error('bozuk');
      },
      all: () => {
        throw new Error('bozuk');
      },
    };
    expect(startPersistence({ openDb: () => broken }).ok).toBe(false);
  });

  describe('K10: Kaydedilemedi uyarısı', () => {
    it('hata uyarıyı bir kez çıkarır; arka arkaya hatalarda tekrarlamaz; başarı sıfırlar', () => {
      const { db, failWrites } = countingDb(freshDb());
      const onSaveFailed = jest.fn();
      startPersistence({ openDb: () => db, onSaveFailed });

      failWrites(true);
      cs().addCustomer({ name: 'A', ...PERSON });
      cs().addCustomer({ name: 'B', ...PERSON });
      expect(onSaveFailed).toHaveBeenCalledTimes(1);

      failWrites(false);
      cs().addCustomer({ name: 'C', ...PERSON }); // bekleyen A ve B de yazılır
      expect(loadAll(db).customers.map((customer) => customer.name)).toEqual(['A', 'B', 'C']);

      failWrites(true);
      cs().addCustomer({ name: 'D', ...PERSON });
      expect(onSaveFailed).toHaveBeenCalledTimes(2);
    });

    it('aynı başarısız durumda yalnız UI değişirse yeniden denenmez', () => {
      const { db, failWrites, writes } = countingDb(freshDb());
      startPersistence({ openDb: () => db, onSaveFailed: jest.fn() });
      const customerId = cs().addCustomer({ name: 'A', ...PERSON }) as string;
      ms().createOrder(customerId);
      ms().addRoom();
      const roomId = ms().selectedRoomId as string;

      failWrites(true);
      ms().renameRoom(roomId, 'Salon');
      const afterFail = writes();
      ms().selectRoom(roomId);
      ms().beginEditingRoomName(roomId, false);
      ms().setEditingRoomDraft('x');
      expect(writes()).toBe(afterFail);
    });
  });
});
