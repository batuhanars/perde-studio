import { defaultShopSettings } from '@shared/domain/catalog';
import type { Customer } from '@shared/domain/customer';
import type { Order } from '@shared/domain/order';
import { emptyPricing } from '@shared/domain/product';
import type { ProductLayer, Room, Window } from '@shared/domain/types';
import { applyRowOps } from './applyRowOps';
import type { Db } from '@shared/persistence/db';
import { diffCustomers, diffOrders, type RowOp } from './diff';
import { loadAll, type PersistedState } from './loadAll';
import { migrate } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

const T0 = '2026-10-09T10:00:00.000Z';
const T1 = '2026-10-09T11:00:00.000Z';

/** Katalog referansları sabit: `persister` referans eşitliğiyle "değişmedi" der. */
const CATALOG = { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() };

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  return db;
}

function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'c1',
    name: 'Ayşe Yılmaz',
    phone: '0532 000 00 00',
    address: 'Kadıköy',
    createdAt: T0,
    archivedAt: null,
    ...overrides,
  };
}

function makeWindow(id: string, sortIndex: number, layers: ProductLayer[], overrides: Partial<Window> = {}): Window {
  return {
    id,
    sortIndex,
    widthSegments: [
      { id: `${id}-s0`, sortIndex: 0, kind: 'wall', width: 20, note: null },
      { id: `${id}-s1`, sortIndex: 1, kind: 'glass', width: 92.5, note: 'çift cam' },
      { id: `${id}-s2`, sortIndex: 2, kind: 'wall', width: null, note: null },
    ],
    leftHeight: 210,
    rightHeight: null,
    productLayers: layers,
    canvasPosition: { x: 1.25, y: 0.5 },
    note: null,
    ...overrides,
  };
}

function makeOrder(rooms: Room[], overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: T0,
    deliveryDate: null,
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms,
    ...overrides,
  };
}

function makeRoom(id: string, sortIndex: number, windows: Window[]): Room {
  return { id, sortIndex, name: `Oda ${sortIndex + 1}`, windows };
}

/** Durumu boş veritabanına yazıp geri okur. */
function roundTrip(state: PersistedState): { db: Db; loaded: PersistedState } {
  const db = freshDb();
  const result = createPersister(db, { customers: [], orders: [], ...CATALOG }, () => T0).flush(state);
  expect(result).toEqual({ status: 'written' });
  return { db, loaded: loadAll(db) };
}

describe('satır <-> domain gidiş-dönüşü', () => {
  it('tül (ölçüsüz): ölçüler NULL yazılır, null olarak döner', () => {
    const tul: ProductLayer = { id: 'p1', type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, pricing: emptyPricing(), width: null, height: null, note: null };
    const state = {
      ...CATALOG,
      customers: [makeCustomer()],
      orders: [makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, [tul])])])],
      ...CATALOG,
    };

    const { db, loaded } = roundTrip(state);

    expect(loaded).toStrictEqual(state);
    const row = db.all<Record<string, unknown>>("SELECT * FROM product_layers WHERE id = 'p1'")[0];
    expect(row.width).toBeNull();
    expect(row.height).toBeNull();
    expect(row.side).toBeNull();
    expect(row.chain_side).toBeNull();
    expect(row.included).toBe(1);
    expect(row.segment_id).toBeNull();
  });

  it('fon: iki taraf; rustik ayrı ürün (B-d), zincir ve dahil değil kalıcı (B-f, B-g)', () => {
    const left: ProductLayer = { id: 'p1', type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, pricing: emptyPricing(), side: 'left', width: 180, height: 255, note: 'dikkat' };
    const right: ProductLayer = { id: 'p2', type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, pricing: emptyPricing(), side: 'right', width: null, height: null, note: null };
    const state = {
      ...CATALOG,
      customers: [makeCustomer()],
      orders: [makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, [left, right])])])],
    };

    const { db, loaded } = roundTrip(state);

    expect(loaded).toStrictEqual(state);
    const rows = db.all<{ id: string; side: string }>('SELECT id, side FROM product_layers ORDER BY sort_index');
    expect(rows.map((row) => row.side)).toEqual(['left', 'right']);

    const rustik: ProductLayer = { id: 'p3', type: 'rustik', included: false, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], attachedLayerIds: [], pricing: { ...emptyPricing(), unit: 'mt' }, width: 364, note: null };
    const stor: ProductLayer = { id: 'p4', type: 'stor', included: false, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false }, chainSide: 'right', pricing: emptyPricing(), width: 90, height: 150, note: null, segmentId: null };
    const second = {
      ...CATALOG,
      customers: [makeCustomer()],
      orders: [makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, [rustik, stor])])])],
    };
    const again = roundTrip(second);
    expect(again.loaded).toStrictEqual(second);
    const stored = again.db.all<Record<string, unknown>>('SELECT id, type, height, chain_side, included FROM product_layers ORDER BY sort_index');
    expect(stored).toEqual([
      { id: 'p3', type: 'rustik', height: null, chain_side: null, included: 0 },
      { id: 'p4', type: 'stor', height: 150, chain_side: 'right', included: 0 },
    ]);
  });

  it('rustik ataması kalıcı: gidiş-dönüş, başka rustike taşıma, ataması düşme ve rustik silme', () => {
    const left: ProductLayer = { id: 'p1', type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, pricing: emptyPricing(), side: 'left', width: null, height: null, note: null };
    const right: ProductLayer = { id: 'p2', type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, pricing: emptyPricing(), side: 'right', width: null, height: null, note: null };
    const rustikA: ProductLayer = { id: 'p3', type: 'rustik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], attachedLayerIds: ['p1', 'p2'], pricing: { ...emptyPricing(), unit: 'adet' }, width: 364, note: null };
    const rustikB: ProductLayer = { id: 'p4', type: 'rustik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], attachedLayerIds: [], pricing: { ...emptyPricing(), unit: 'mt' }, width: null, note: null };
    const stateOf = (layers: ProductLayer[]) => ({
      ...CATALOG,
      customers: [makeCustomer()],
      orders: [makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, layers)])])],
    });

    const db = freshDb();
    const persister = createPersister(db, { customers: [], orders: [], ...CATALOG }, () => T0);
    const first = stateOf([left, right, rustikA, rustikB]);
    persister.flush(first);
    expect(loadAll(db)).toStrictEqual(first);
    expect(db.all('SELECT id, rustik_layer_id FROM rustik_attachments ORDER BY id')).toEqual([
      { id: 'p1', rustik_layer_id: 'p3' },
      { id: 'p2', rustik_layer_id: 'p3' },
    ]);

    // p2 ikinci rustike taşınır (aynı satır güncellenir), p1 kalır.
    const moved = stateOf([left, right, { ...rustikA, attachedLayerIds: ['p1'] }, { ...rustikB, attachedLayerIds: ['p2'] }]);
    persister.flush(moved);
    expect(loadAll(db)).toStrictEqual(moved);
    expect(db.all('SELECT id, rustik_layer_id FROM rustik_attachments WHERE deleted = 0 ORDER BY id')).toEqual([
      { id: 'p1', rustik_layer_id: 'p3' },
      { id: 'p2', rustik_layer_id: 'p4' },
    ]);

    // p1 silinir, rustik kalır: atama tombstone olur, rustikte boş döner.
    const dropped = stateOf([right, { ...rustikA, attachedLayerIds: [] }, { ...rustikB, attachedLayerIds: ['p2'] }]);
    persister.flush(dropped);
    expect(loadAll(db)).toStrictEqual(dropped);
    expect(db.all("SELECT id FROM rustik_attachments WHERE deleted = 1")).toEqual([{ id: 'p1' }]);

    // Geri al: p1 ve ataması dirilir.
    persister.flush(moved);
    expect(loadAll(db)).toStrictEqual(moved);

    // Rustik silinince ataması da gider.
    const removed = stateOf([left, right, { ...rustikA, attachedLayerIds: ['p1'] }]);
    persister.flush(removed);
    expect(loadAll(db)).toStrictEqual(removed);
    expect(db.all("SELECT id FROM rustik_attachments WHERE deleted = 0")).toEqual([{ id: 'p1' }]);
  });

  it('mekanik: camlı (segment_id dolu) ve camsız (segmentId null)', () => {
    const glassed: ProductLayer = { id: 'p1', type: 'stor', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false }, chainSide: null, pricing: emptyPricing(), width: 90, height: null, note: null, segmentId: 'w1-s1' };
    const glassless: ProductLayer = { id: 'p2', type: 'plise', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, kind: null, frameColor: null, pane: null }, chainSide: null, pricing: emptyPricing(), width: null, height: null, note: null, segmentId: null };
    const bare: Window = makeWindow('w2', 1, [glassless], {
      widthSegments: [{ id: 'w2-s0', sortIndex: 0, kind: 'wall', width: null, note: null }],
    });
    const state = {
      ...CATALOG,
      customers: [makeCustomer()],
      orders: [makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, [glassed]), bare])])],
    };

    const { db, loaded } = roundTrip(state);

    expect(loaded).toStrictEqual(state);
    const rows = db.all<{ id: string; segment_id: string | null }>('SELECT id, segment_id FROM product_layers ORDER BY id');
    expect(rows).toEqual([
      { id: 'p1', segment_id: 'w1-s1' },
      { id: 'p2', segment_id: null },
    ]);
  });

  it('arşivli müşteri/sipariş, doldurulmuş F1-4 alanları ve birden çok oda/pencere sırası korunur', () => {
    const state = {
      ...CATALOG,
      customers: [makeCustomer(), makeCustomer({ id: 'c2', name: 'Veli', phone: null, address: null, archivedAt: T1 })],
      orders: [
        makeOrder(
          [
            makeRoom('r1', 0, [makeWindow('w1', 0, []), makeWindow('w2', 1, [])]),
            makeRoom('r2', 1, [makeWindow('w3', 0, [])]),
          ],
          { deliveryDate: '2026-11-01T00:00:00.000Z', modelNo: 'M-12', note: 'acil', archivedAt: T1 },
        ),
        makeOrder([], { id: 'o2', number: 2, customerId: 'c2', status: 'draft' }),
      ],
    };

    expect(roundTrip(state).loaded).toStrictEqual(state);
  });

  it('tombstone\'lu satırlar yüklenmez', () => {
    const db = freshDb();
    const order = makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, [])])]);
    const persister = createPersister(db, { customers: [], orders: [], ...CATALOG }, () => T0);
    const customers = [makeCustomer()];
    persister.flush({ customers, orders: [order], ...CATALOG });
    persister.flush({ customers, orders: [{ ...order, rooms: [] }], ...CATALOG });

    expect(loadAll(db).orders[0].rooms).toEqual([]);
    expect(db.all("SELECT id FROM rooms WHERE deleted = 1")).toHaveLength(1);
  });

  it('ebeveyni yüklenmeyen satır ağaca girmez ve console.warn basılır', () => {
    const db = freshDb();
    const customers = [makeCustomer()];
    const order = makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, [])])]);
    createPersister(db, { customers: [], orders: [], ...CATALOG }, () => T0).flush({ customers, orders: [order], ...CATALOG });
    // Müşteriyi elle tombstone'la: sipariş ve altı yetim kalır.
    db.run("UPDATE customers SET deleted = 1 WHERE id = 'c1'", []);

    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const loaded = loadAll(db);

    expect(loaded).toEqual({ customers: [], orders: [], ...CATALOG });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('orders: 1');
    warn.mockRestore();
  });
});

function tablesOf(ops: RowOp[]): string[] {
  return ops.map((op) => `${op.kind}:${op.table}`);
}

describe('diffOrders', () => {
  const layerA: ProductLayer = { id: 'p1', type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, pricing: emptyPricing(), width: null, height: null, note: null };
  const layerB: ProductLayer = { id: 'p2', type: 'stor', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false }, chainSide: null, pricing: emptyPricing(), width: null, height: null, note: null, segmentId: 'w1-s1' };
  const base = [makeOrder([makeRoom('r1', 0, [makeWindow('w1', 0, [layerA, layerB]), makeWindow('w2', 1, [])])])];

  it('aynı referans -> []', () => {
    expect(diffOrders(base, base)).toEqual([]);
    expect(diffCustomers([], [])).toEqual([]);
  });

  it('içeriği aynı ama referansı farklı kopya -> []  (doğruluk alan karşılaştırmasından)', () => {
    expect(diffOrders(base, structuredClone(base))).toEqual([]);
  });

  it('tek ölçü değişimi -> tek upsert', () => {
    const next = structuredClone(base);
    next[0].rooms[0].windows[0].widthSegments[1].width = 95;

    const ops = diffOrders(base, next);

    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ kind: 'upsert', table: 'width_segments', row: { id: 'w1-s1', width: 95 } });
  });

  it('ölçü null\'a dönünce NULL olarak upsert edilir (0 değil)', () => {
    const next = structuredClone(base);
    next[0].rooms[0].windows[0].widthSegments[1].width = null;

    const ops = diffOrders(base, next);

    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ kind: 'upsert', table: 'width_segments', row: { width: null } });
  });

  it('pencere silme -> pencere + parçaları + katmanları tombstone, başka şeye dokunmaz', () => {
    const next = [makeOrder([makeRoom('r1', 0, [base[0].rooms[0].windows[1]])])];

    const ops = diffOrders(base, next);

    expect(ops.every((op) => op.kind === 'tombstone')).toBe(true);
    const ids = ops.map((op) => (op.kind === 'tombstone' ? op.id : '')).sort();
    // Her katmanın fiyat satırı da (layer_prices, v27) tombstone olur: p1, p2 ikişer kez.
    expect(ids).toEqual(['p1', 'p1', 'p2', 'p2', 'w1', 'w1-s0', 'w1-s1', 'w1-s2'].sort());
  });

  it('silinen sipariş -> kendisi ve bütün torunları tombstone', () => {
    const ops = diffOrders(base, []);
    expect(ops.every((op) => op.kind === 'tombstone')).toBe(true);
    expect(tablesOf(ops).filter((entry) => entry === 'tombstone:orders')).toHaveLength(1);
    expect(ops).toHaveLength(1 + 1 + 1 + 2 + 6 + 2 + 2); // sipariş, sipariş fiyatı, oda, 2 pencere, 2x3 parça, 2 katman, 2 katman fiyatı
  });

  it('silinip geri gelen pencere -> upsert\'lerle dirilir (deleted = 0)', () => {
    const db = freshDb();
    const customers = [makeCustomer()];
    const persister = createPersister(db, { customers: [], orders: [], ...CATALOG }, () => T0);
    persister.flush({ customers, orders: base, ...CATALOG });
    const without = [makeOrder([makeRoom('r1', 0, [base[0].rooms[0].windows[1]])])];
    persister.flush({ customers, orders: without, ...CATALOG });
    expect(db.all("SELECT id FROM windows WHERE deleted = 1")).toHaveLength(1);

    const ops = diffOrders(without, base);
    expect(ops.every((op) => op.kind === 'upsert')).toBe(true);
    expect(ops).toHaveLength(1 + 3 + 2 + 2); // pencere, 3 parça, 2 katman, 2 katman fiyatı

    persister.flush({ customers, orders: base, ...CATALOG });
    expect(db.all("SELECT id FROM windows WHERE deleted = 1")).toHaveLength(0);
    expect(db.all("SELECT id FROM product_layers WHERE deleted = 1")).toHaveLength(0);
    expect(loadAll(db).orders).toStrictEqual(base);
  });

  it('upsert sırası ebeveyn önce: sipariş, oda, pencere, parça, katman', () => {
    const ops = diffOrders([], base);
    const tables: string[] = ops.map((op) => op.table);
    const order = ['orders', 'rooms', 'windows', 'width_segments', 'product_layers'];
    const firstSeen = order.map((table) => tables.indexOf(table));
    const lastSeen = order.map((table) => tables.lastIndexOf(table));
    for (let i = 0; i < order.length - 1; i += 1) {
      expect(lastSeen[i]).toBeLessThan(firstSeen[i + 1]);
    }
    // Bu ağaçta katman p2, w1-s1 parçasına bağlı: parça satırı katmandan önce.
    expect(tables.indexOf('width_segments')).toBeLessThan(tables.indexOf('product_layers'));
  });

  it('başka odaya taşınan pencere tombstone değil upsert olur', () => {
    const win = base[0].rooms[0].windows[1];
    const prev = [makeOrder([makeRoom('r1', 0, [win]), makeRoom('r2', 1, [])])];
    const next = [makeOrder([makeRoom('r1', 0, []), makeRoom('r2', 1, [win])])];

    const ops = diffOrders(prev, next);

    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ kind: 'upsert', table: 'windows', row: { id: 'w2', room_id: 'r2' } });
  });
});

describe('diffCustomers', () => {
  it('yeni müşteri upsert, arşivleme tek upsert, olmayan tombstone', () => {
    const a = makeCustomer();
    const b = makeCustomer({ id: 'c2', name: 'Veli' });

    expect(diffCustomers([], [a])).toMatchObject([{ kind: 'upsert', table: 'customers' }]);
    const archived = diffCustomers([a, b], [a, { ...b, archivedAt: T1 }]);
    expect(archived).toHaveLength(1);
    expect(archived[0]).toMatchObject({ kind: 'upsert', row: { id: 'c2', archived_at: T1 } });
    expect(diffCustomers([a, b], [a])).toEqual([{ kind: 'tombstone', table: 'customers', id: 'c2' }]);
  });
});

describe('applyRowOps', () => {
  it('upsert updated_at = now ve deleted = 0 yazar; tombstone satırı silmez', () => {
    const db = freshDb();
    const customer = makeCustomer();
    applyRowOps(db, diffCustomers([], [customer]), T0);
    expect(db.all<{ updated_at: string; deleted: number }>('SELECT updated_at, deleted FROM customers')).toEqual([
      { updated_at: T0, deleted: 0 },
    ]);

    applyRowOps(db, diffCustomers([customer], []), T1);
    expect(db.all<{ updated_at: string; deleted: number }>('SELECT updated_at, deleted FROM customers')).toEqual([
      { updated_at: T1, deleted: 1 },
    ]);
  });

  it('işlem yarıda hata verirse hiçbir şey yazılmaz (geri sarılır)', () => {
    const db = freshDb();
    const good: RowOp = { kind: 'upsert', table: 'customers', row: { id: 'c1', name: 'A', phone: null, address: null, created_at: T0, archived_at: null } };
    // Olmayan müşteriye bağlı sipariş: FK ihlali.
    const bad: RowOp = {
      kind: 'upsert',
      table: 'orders',
      row: { id: 'o1', customer_id: 'yok', number: 1, status: 'draft', order_date: T0, delivery_date: null, model_no: null, note: null, archived_at: null, locked_at: null, cancelled_at: null, installation_on: null, installation_time: null, completed_at: null, completion_kind: null, on_hold_at: null, on_hold_note: null, deposit_on: null, payment_terms: null },
    };

    expect(() => applyRowOps(db, [good, bad], T0)).toThrow();
    expect(db.all('SELECT id FROM customers')).toEqual([]);
  });
});

describe('createPersister', () => {
  /** `run`ı isteğe bağlı bozan sarmalayıcı: yazım hatasını taklit eder. */
  function flakyDb(db: Db): { db: Db; failing: { value: boolean } } {
    const failing = { value: false };
    return {
      failing,
      db: {
        ...db,
        run: (sql, params) => {
          if (failing.value) throw new Error('disk dolu');
          db.run(sql, params);
        },
      },
    };
  }

  it('referanslar aynıysa SQL\'e hiç dokunmaz', () => {
    const real = freshDb();
    const run = jest.fn(real.run);
    const persister = createPersister({ ...real, run }, { customers: [], orders: [], ...CATALOG }, () => T0);
    const state = { customers: [makeCustomer()], orders: [], ...CATALOG };

    expect(persister.flush(state)).toEqual({ status: 'written' });
    run.mockClear();
    expect(persister.flush(state)).toEqual({ status: 'unchanged' });
    expect(persister.flush({ ...state })).toEqual({ status: 'unchanged' });
    expect(run).not.toHaveBeenCalled();
  });

  it('applyRowOps hata atarsa son yazılmış durum ilerlemez; sonraki flush bekleyeni de yazar', () => {
    const { db: flaky, failing } = flakyDb(freshDb());
    const persister = createPersister(flaky, { customers: [], orders: [], ...CATALOG }, () => T0);

    const first = [makeCustomer()];
    expect(persister.flush({ customers: first, orders: [], ...CATALOG })).toEqual({ status: 'written' });

    // 2. adım: yazım başarısız.
    const second = [...first, makeCustomer({ id: 'c2', name: 'Veli' })];
    failing.value = true;
    const failed = persister.flush({ customers: second, orders: [], ...CATALOG });
    expect(failed.status).toBe('failed');
    expect(loadAll(flaky).customers).toEqual(first);

    // Aynı durumu tekrar flush etmek 'unchanged' DEĞİL: hâlâ bekleyen fark var.
    expect(persister.flush({ customers: second, orders: [], ...CATALOG }).status).toBe('failed');

    // 3. adım: disk düzeldi, yeni değişiklik geldi; 2. adımın farkı da yazılmalı.
    failing.value = false;
    const third = [...second, makeCustomer({ id: 'c3', name: 'Zeynep' })];
    expect(persister.flush({ customers: third, orders: [], ...CATALOG })).toEqual({ status: 'written' });
    expect(loadAll(flaky).customers.map((customer) => customer.id)).toEqual(['c1', 'c2', 'c3']);
  });

  it('müşteri + sipariş tek işlemde: sipariş yazımı başarısızsa müşteri de yazılmaz', () => {
    const db = freshDb();
    const persister = createPersister(db, { customers: [], orders: [], ...CATALOG }, () => T0);
    // customerId'si olmayan bir müşteriye bağlı sipariş: FK ihlali.
    const state = { customers: [makeCustomer()], orders: [makeOrder([], { customerId: 'yok' })], ...CATALOG };

    expect(persister.flush(state).status).toBe('failed');
    expect(db.all('SELECT id FROM customers')).toEqual([]);
  });
});
