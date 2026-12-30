import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings, type Fabric, type PleatType, type ProductVariant } from '@shared/domain/catalog';
import type { Order } from '@shared/domain/order';
import { emptyPricing } from '@shared/domain/product';
import type { FonLayer, ProductLayer, RustikLayer, TulLayer } from '@shared/domain/types';
import { applyPulledRows, applyRowOps, markLiveRowsPending, TOMBSTONE_PURGE } from './applyRowOps';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { diffCatalog, diffOrders, type RowOp } from './diff';
import { loadAll, type PersistedState } from './loadAll';
import { migrate, readUserVersion } from './migrations';
import { createPersister } from './persister';
import { PRICE_TABLE_NAMES } from '@shared/persistence/rows';
import { clearPending } from './testing/syncFixture';
import { openNodeDb } from './testing/nodeDb';
import { readPendingSummary, selectPendingRows } from './syncState';
import { copyAsV26, initV26 } from './testing/toV26';

// Senkron K4b2-2: fiyat tabloları üzerinden kalıcılık (test 3), fark (test 4), v26 yedeği (test 6) ve eşitleme durumu.

const T0 = '2026-11-30T10:00:00.000Z';
const T1 = '2026-11-30T11:00:00.000Z';

type Row = Record<string, SqlValue>;

const fabric = (overrides: Partial<Fabric> = {}): Fabric => ({
  id: 'f1',
  category: 'fabric',
  brand: 'Marka',
  brandId: null,
  model: 'Model 1',
  color: 'Krem',
  unit: 'mt',
  unitPrice: 120.5,
  priceUpdatedAt: '2026-11-20T08:00:00.000Z',
  lastUsedAt: '2026-11-25T08:00:00.000Z',
  createdAt: T0,
  archivedAt: null,
  ...overrides,
});

const pleat: PleatType = { id: 'pl1', sortIndex: 0, name: 'Pileli', ratio: 2.5, archivedAt: null };

const variant = (overrides: Partial<ProductVariant> = {}): ProductVariant => ({
  id: 'v1',
  productType: 'jaluzi',
  sortIndex: 0,
  name: 'Ahşap 25 mm',
  unit: 'm2',
  unitPrice: 900.5,
  optionKey: null,
  archivedAt: null,
  ...overrides,
});

const tul = (overrides: Partial<TulLayer> = {}): TulLayer => ({
  id: 'p-tul',
  type: 'tul',
  included: true,
  supplyStatus: 'ordered', supplyOrderedAt: null,
  options: { color: null, gather: null },
  pricing: { fabricId: 'f1', variantId: 'v1', pleatTypeId: 'pl1', quantity: 3.75, quantityManual: true, unitPrice: 99.99 },
  width: 150,
  height: 200,
  note: null,
  addons: [
    { id: 'ad1', name: 'Kurdele', unit: 'mt', quantity: 4, unitPrice: 5.5, source: 'manual', supplyStatus: 'not_ordered', supplyOrderedAt: null },
    { id: 'ad2', name: 'Pens', unit: 'adet', quantity: 1, unitPrice: null, source: 'option', supplyStatus: 'not_ordered', supplyOrderedAt: null },
  ],
  ...overrides,
});

const fon: FonLayer = {
  id: 'p-fon',
  type: 'fon',
  side: 'left',
  segmentId: null,
  included: false,
  supplyStatus: 'not_ordered', supplyOrderedAt: null,
  options: { color: null, gather: false, border: null, fringe: null, pompom: null },
  pricing: emptyPricing(),
  width: null,
  height: null,
  note: 'Fon notu',
  addons: [],
};

const rustik: RustikLayer = {
  id: 'p-rustik',
  type: 'rustik',
  included: true,
  supplyStatus: 'not_ordered', supplyOrderedAt: null,
  pricing: { ...emptyPricing(), quantity: 2, unitPrice: 40, unit: 'mt' },
  width: 200,
  note: null,
  addons: [],
  attachedLayerIds: ['p-tul'],
};

function order(overrides: Partial<Order> = {}, layers: ProductLayer[] = [tul(), fon, rustik]): Order {
  return {
    id: 'o1',
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: T0,
    deliveryDate: '2026-12-15',
    modelNo: 'M-7',
    note: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: 1.2,
    discountIncludesItems: true,
    paymentTerms: 'Peşin',
    deposit: 500.5,
    depositMethod: 'cash',
    payments: [{ id: 'pay1', paidOn: '2026-11-29', amount: 250, method: 'transfer' }],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [
      { id: 'i1', name: 'Korniş', quantity: 3, unit: 'adet', unitPrice: 15.25, supplyStatus: 'ordered', supplyOrderedAt: null },
      { id: 'i2', name: 'Halka', quantity: null, unit: 'adet', unitPrice: null, supplyStatus: 'not_ordered', supplyOrderedAt: null },
    ],
    rooms: [
      {
        id: 'r1',
        sortIndex: 0,
        name: 'Salon',
        windows: [
          {
            id: 'w1',
            sortIndex: 0,
            widthSegments: [
              { id: 'w1-s0', sortIndex: 0, kind: 'glass', width: 120.5, note: null },
              { id: 'w1-s1', sortIndex: 1, kind: 'wall', width: null, note: 'Parça notu' },
            ],
            leftHeight: 210,
            rightHeight: null,
            productLayers: layers,
            canvasPosition: { x: 1.5, y: 2 },
            note: null,
          },
        ],
      },
    ],
    ...overrides,
  };
}

const CATALOG = {
  brands: [],
  fabrics: [fabric(), fabric({ id: 'f2', model: 'Model 2', unitPrice: null, priceUpdatedAt: null, lastUsedAt: null })],
  pleatTypes: [pleat],
  productVariants: [variant(), variant({ id: 'v2', name: 'Fiyatsız', unitPrice: null })],
  contractClauses: [],
  settings: defaultShopSettings(),
};

function state(orders: Order[] = [order()]): PersistedState {
  return {
    customers: [{ id: 'c1', name: 'Deneme Müşteri', phone: null, address: null, createdAt: T0, archivedAt: null }],
    orders,
    ...CATALOG,
  };
}

const EMPTY: PersistedState = { customers: [], orders: [], brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() };

function written(next: PersistedState = state()): Db {
  const db = openNodeDb();
  migrate(db);
  expect(createPersister(db, EMPTY, () => T0).flush(next)).toEqual({ status: 'written' });
  return db;
}

const tablesOf = (ops: readonly RowOp[]): string[] => ops.map((op) => `${op.kind}:${op.table}`);

describe('kalıcılık gidiş-dönüşü: domain -> satırlar (6 fiyat tablosu) -> domain', () => {
  it('fiyatlı yapı aynen döner; fiyatlar kendi tablolarında, ana tablolarda fiyat sütunu yok', () => {
    const next = state();
    const db = written(next);

    expect(loadAll(db)).toStrictEqual(next);

    const rows = (sql: string): Row[] => db.all<Row>(sql);
    expect(rows('SELECT id, order_id, unit_price FROM layer_prices ORDER BY id')).toEqual([
      { id: 'p-fon', order_id: 'o1', unit_price: null },
      { id: 'p-rustik', order_id: 'o1', unit_price: 40 },
      { id: 'p-tul', order_id: 'o1', unit_price: 99.99 },
    ]);
    expect(rows('SELECT id, unit_price FROM addon_prices ORDER BY id')).toEqual([
      { id: 'ad1', unit_price: 5.5 },
      { id: 'ad2', unit_price: null },
    ]);
    expect(rows('SELECT id, order_id, unit_price FROM order_item_prices ORDER BY id')).toEqual([
      { id: 'i1', order_id: 'o1', unit_price: 15.25 },
      { id: 'i2', order_id: 'o1', unit_price: null },
    ]);
    expect(rows('SELECT * FROM order_prices')[0]).toMatchObject({
      id: 'o1',
      order_id: 'o1',
      discount: null,
      discount_percent: null,
      discount_divisor: 1.2,
      discount_includes_items: 1,
      deposit: 500.5,
      deposit_method: 'cash',
    });
    expect(rows('SELECT id, unit_price, price_updated_at FROM fabric_prices ORDER BY id')).toEqual([
      { id: 'f1', unit_price: 120.5, price_updated_at: '2026-11-20T08:00:00.000Z' },
      { id: 'f2', unit_price: null, price_updated_at: null },
    ]);
    expect(rows('SELECT id, unit_price FROM variant_prices ORDER BY id')).toEqual([
      { id: 'v1', unit_price: 900.5 },
      { id: 'v2', unit_price: null },
    ]);
    // sipariş altı bütün satırlar order_id taşır
    for (const table of ['rooms', 'windows', 'width_segments', 'product_layers', 'rustik_attachments', 'layer_addons']) {
      expect(rows(`SELECT DISTINCT order_id FROM ${table}`)).toEqual([{ order_id: 'o1' }]);
    }
    for (const table of ['orders', 'product_layers', 'layer_addons', 'order_items', 'fabrics', 'product_variants']) {
      const names = db.all<{ name: string }>(`PRAGMA table_info(${table})`).map((column) => column.name);
      expect(names).not.toContain('unit_price');
    }
  });

  it('boş fiyat NULL kalır, 0 olmaz; fiyat girilip silinince NULL\'a döner', () => {
    const next = state([order({}, [tul({ pricing: { ...tul().pricing, unitPrice: null } })])]);
    const db = written(next);
    expect(db.all('SELECT unit_price FROM layer_prices WHERE id = ?', ['p-tul'])).toEqual([{ unit_price: null }]);

    const persister = createPersister(db, next, () => T1);
    const priced = state([order({}, [tul({ pricing: { ...tul().pricing, unitPrice: 10 } })])]);
    persister.flush(priced);
    expect(db.all('SELECT unit_price FROM layer_prices WHERE id = ?', ['p-tul'])).toEqual([{ unit_price: 10 }]);
    persister.flush(next);
    expect(db.all('SELECT unit_price FROM layer_prices WHERE id = ?', ['p-tul'])).toEqual([{ unit_price: null }]);
    expect(loadAll(db)).toStrictEqual(next);
  });

  it('silinen sipariş ve kalem: ana satırla birlikte fiyat satırı da tombstone, yüklemede görünmez', () => {
    const next = state();
    const db = written(next);
    const withoutItem = state([order({ items: [order().items[0]] })]);
    createPersister(db, next, () => T1).flush(withoutItem);
    expect(db.all('SELECT id, deleted FROM order_items ORDER BY id')).toEqual([
      { id: 'i1', deleted: 0 },
      { id: 'i2', deleted: 1 },
    ]);
    expect(db.all('SELECT id, deleted FROM order_item_prices ORDER BY id')).toEqual([
      { id: 'i1', deleted: 0 },
      { id: 'i2', deleted: 1 },
    ]);
    expect(loadAll(db).orders[0].items.map((item) => item.id)).toEqual(['i1']);

    createPersister(db, withoutItem, () => T1).flush(state([]));
    for (const table of ['orders', 'order_prices', 'layer_prices', 'addon_prices', 'order_item_prices']) {
      expect(db.all(`SELECT id FROM ${table} WHERE deleted = 0`)).toEqual([]);
    }
    expect(loadAll(db).orders).toEqual([]);
  });

  it('fiyat tablolarına tombstone temizliği uygulanmaz (kişisel veri yok)', () => {
    for (const table of PRICE_TABLE_NAMES) expect(TOMBSTONE_PURGE).not.toHaveProperty(table);
  });
});

describe('diff (test 4): fiyat yalnız fiyat satırını, ölçü yalnız ana satırı yazar', () => {
  const base = [order()];
  const edit = (change: (draft: Order) => void): Order[] => {
    const draft = structuredClone(base[0]);
    change(draft);
    return [draft];
  };

  it('değişiklik yok -> işlem yok', () => {
    expect(diffOrders(base, structuredClone(base))).toEqual([]);
  });

  it('katman birim fiyatı -> yalnız layer_prices', () => {
    const ops = diffOrders(base, edit((o) => { o.rooms[0].windows[0].productLayers[0].pricing.unitPrice = 120; }));
    expect(tablesOf(ops)).toEqual(['upsert:layer_prices']);
    expect(ops[0]).toMatchObject({ row: { id: 'p-tul', order_id: 'o1', unit_price: 120 } });
  });

  it('ek kalem fiyatı -> yalnız addon_prices; kalem fiyatı -> yalnız order_item_prices', () => {
    expect(tablesOf(diffOrders(base, edit((o) => { o.rooms[0].windows[0].productLayers[0].addons[1].unitPrice = 3; })))).toEqual(['upsert:addon_prices']);
    expect(tablesOf(diffOrders(base, edit((o) => { o.items[1].unitPrice = 8; })))).toEqual(['upsert:order_item_prices']);
  });

  it('iskonto ve kapora -> yalnız order_prices (sipariş satırı değişmez)', () => {
    expect(tablesOf(diffOrders(base, edit((o) => { o.discountDivisor = 1.5; })))).toEqual(['upsert:order_prices']);
    expect(tablesOf(diffOrders(base, edit((o) => { o.deposit = 700; o.depositMethod = 'card'; })))).toEqual(['upsert:order_prices']);
    expect(tablesOf(diffOrders(base, edit((o) => { o.discountIncludesItems = false; })))).toEqual(['upsert:order_prices']);
  });

  it('ölçü, not, miktar -> yalnız ana satır (fiyat satırı yazılmaz)', () => {
    expect(tablesOf(diffOrders(base, edit((o) => { o.rooms[0].windows[0].leftHeight = 215; })))).toEqual(['upsert:windows']);
    expect(tablesOf(diffOrders(base, edit((o) => { o.rooms[0].windows[0].widthSegments[0].width = 130; })))).toEqual(['upsert:width_segments']);
    expect(tablesOf(diffOrders(base, edit((o) => { o.rooms[0].windows[0].productLayers[0].pricing.quantity = 4; })))).toEqual(['upsert:product_layers']);
    expect(tablesOf(diffOrders(base, edit((o) => { o.items[0].quantity = 5; })))).toEqual(['upsert:order_items']);
    expect(tablesOf(diffOrders(base, edit((o) => { o.note = 'yeni'; })))).toEqual(['upsert:orders']);
  });

  it('kalem silinince ana satır ve fiyat satırı birlikte tombstone', () => {
    const ops = diffOrders(base, edit((o) => { o.items.pop(); }));
    expect(tablesOf(ops).sort()).toEqual(['tombstone:order_item_prices', 'tombstone:order_items']);
    expect(ops.map((op) => (op.kind === 'tombstone' ? op.id : ''))).toEqual(['i2', 'i2']);
  });

  it('katman silinince katman, fiyatı, ek kalemleri ve onların fiyatları tombstone', () => {
    const ops = diffOrders(base, edit((o) => { o.rooms[0].windows[0].productLayers = []; }));
    expect(ops.every((op) => op.kind === 'tombstone')).toBe(true);
    expect(tablesOf(ops).sort()).toEqual(
      [
        ...Array(2).fill('tombstone:addon_prices'),
        ...Array(2).fill('tombstone:layer_addons'),
        ...Array(3).fill('tombstone:layer_prices'),
        ...Array(3).fill('tombstone:product_layers'),
        'tombstone:rustik_attachments',
      ].sort(),
    );
  });

  it('yeni katman: ana satır önce, fiyat satırı hemen ardından (FK sırası)', () => {
    const ops = diffOrders(base, edit((o) => { o.rooms[0].windows[0].productLayers.push({ ...fon, id: 'p-fon2' }); }));
    expect(tablesOf(ops)).toEqual(['upsert:product_layers', 'upsert:layer_prices']);
  });

  it('katalog: kumaş fiyatı -> yalnız fabric_prices; marka -> yalnız fabrics; tür fiyatı -> yalnız variant_prices', () => {
    const prev = { ...CATALOG };
    const next = (fabrics: Fabric[], variants: ProductVariant[] = prev.productVariants) => diffCatalog(prev, { ...prev, fabrics: [...fabrics], productVariants: [...variants] });
    expect(tablesOf(next([fabric({ unitPrice: 130 }), CATALOG.fabrics[1]]))).toEqual(['upsert:fabric_prices']);
    expect(tablesOf(next([fabric({ brand: 'Başka' }), CATALOG.fabrics[1]]))).toEqual(['upsert:fabrics']);
    expect(tablesOf(next(CATALOG.fabrics, [variant({ unitPrice: 1000 }), CATALOG.productVariants[1]]))).toEqual(['upsert:variant_prices']);
    // son kullanım yerelde kalır ama ana satırı yazar (fabrics.last_used_at)
    expect(tablesOf(next([fabric({ lastUsedAt: T1 }), CATALOG.fabrics[1]]))).toEqual(['upsert:fabrics']);
  });

  it('yazım: fiyat değişince yalnız fiyat satırı bekler işaretlenir, ana satırın sync_rev\'i artmaz', () => {
    const db = written();
    clearPending(db);
    const persister = createPersister(db, state(), () => T1);
    persister.flush(state(edit((o) => { o.rooms[0].windows[0].productLayers[0].pricing.unitPrice = 120; })));
    expect(selectPendingRows(db).map((row) => `${row.table}:${(row.row as { id: string }).id}`)).toEqual(['layer_prices:p-tul']);
    expect(db.all('SELECT sync_rev FROM product_layers WHERE id = ?', ['p-tul'])).toEqual([{ sync_rev: 1 }]);
  });
});

describe('eşitleme durumu: sayaçlar fiyat tablolarını kapsar', () => {
  it('bekleyen yalnız fiyat satırı: sipariş sayılır, müşteri/ayar sayılmaz', () => {
    const db = written();
    clearPending(db);
    applyRowOps(db, [{ kind: 'upsert', table: 'layer_prices', row: { id: 'p-tul', order_id: 'o1', unit_price: 1 } }], T1);
    expect(readPendingSummary(db)).toEqual({ pendingOrderCount: 1, pendingCustomerCount: 0, pendingSettings: false, oldestPendingAt: T1 });
  });

  it('her fiyat tablosu kendi siparişine sayılır; katalog fiyatları pendingSettings\'e girer', () => {
    const db = written(state([order(), order({ id: 'o2', number: 2, payments: [], items: [], rooms: [] })]));
    clearPending(db);
    expect(readPendingSummary(db).pendingOrderCount).toBe(0);
    applyRowOps(
      db,
      [
        { kind: 'upsert', table: 'order_prices', row: { id: 'o2', order_id: 'o2', discount: 5, discount_percent: null, discount_divisor: null, discount_includes_items: 0, deposit: null, deposit_method: null } },
        { kind: 'upsert', table: 'addon_prices', row: { id: 'ad1', order_id: 'o1', unit_price: 6 } },
        { kind: 'upsert', table: 'order_item_prices', row: { id: 'i1', order_id: 'o1', unit_price: 16 } },
      ],
      T1,
    );
    expect(readPendingSummary(db)).toMatchObject({ pendingOrderCount: 2, pendingCustomerCount: 0, pendingSettings: false });

    clearPending(db);
    applyRowOps(db, [{ kind: 'upsert', table: 'fabric_prices', row: { id: 'f1', unit_price: 1, price_updated_at: T1 } }], T1);
    expect(readPendingSummary(db)).toMatchObject({ pendingOrderCount: 0, pendingSettings: true });
    clearPending(db);
    applyRowOps(db, [{ kind: 'upsert', table: 'variant_prices', row: { id: 'v1', unit_price: 1 } }], T1);
    expect(readPendingSummary(db)).toMatchObject({ pendingOrderCount: 0, pendingSettings: true });
  });

  it('ilk yükleme hazırlığı: canlı fiyat satırları da işaretlenir, silinmişlerinki kalkar', () => {
    const next = state();
    const db = written(next);
    createPersister(db, next, () => T1).flush(state([order({ items: [order().items[0]] })]));
    markLiveRowsPending(db, '2026-11-30T12:00:00.000Z');
    expect(db.all('SELECT id, sync_pending FROM order_item_prices ORDER BY id')).toEqual([
      { id: 'i1', sync_pending: 1 },
      { id: 'i2', sync_pending: 0 },
    ]);
    for (const table of PRICE_TABLE_NAMES) {
      expect(db.all(`SELECT id FROM ${table} WHERE deleted = 0 AND sync_pending = 0`)).toEqual([]);
    }
  });

  it('çekilen fiyat satırı yerele yazılır ve yük sayılmaz', () => {
    const db = written();
    clearPending(db);
    const changed = applyPulledRows(
      db,
      { layer_prices: [{ row: { id: 'p-tul', order_id: 'o1', unit_price: 55 }, deleted: false }] },
      T1,
    );
    expect(changed).toBe(1);
    expect(loadAll(db).orders[0].rooms[0].windows[0].productLayers[0].pricing.unitPrice).toBe(55);
    expect(selectPendingRows(db)).toEqual([]);
  });
});

describe('yedek (test 6): v26 yedeği v27 uygulamada geri yüklenir', () => {
  let tmpDir: string;
  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v27-'));
  });
  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('v26 dosyası: inspectBackup v27\'ye çıkarır, restoreFromFile veriyi tam yükler (fiyatlar, iskonto, kapora, katalog)', () => {
    const next = state([order(), order({ id: 'o2', number: 2, lockedAt: '2026-11-29T12:00:00.000Z', deposit: 1000, depositMethod: 'transfer', payments: [], items: [], rooms: [] })]);
    const source = written(next);

    // v26 yedek dosyası (eski uygulamanın VACUUM INTO çıktısı gibi)
    const backupPath = path.join(tmpDir, 'v26.db');
    const old = openNodeDb(backupPath);
    initV26(old);
    copyAsV26(source, old);
    old.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    expect(readUserVersion(old)).toBe(26);
    old.close();

    const candidate = openNodeDb(backupPath);
    const inspection = inspectBackup(candidate);
    expect(inspection).toEqual({ ok: true, snapshotAt: T0, customerCount: 1, orderCount: 2 });
    expect(readUserVersion(candidate)).toBe(34);
    candidate.close();

    // canlı veritabanı v27, içinde başka veri var
    const live = openNodeDb();
    migrate(live);
    createPersister(live, EMPTY, () => T1).flush({ ...state([order({ id: 'oX', number: 9, deposit: 1 })]), customers: [{ id: 'cX', name: 'Başka', phone: null, address: null, createdAt: T1, archivedAt: null }] });

    restoreFromFile(live, backupPath, T0);

    // o2 boş ve sözleşmesiz: eski kilidi v32'de açılır (MT §8).
    expect(loadAll(live)).toStrictEqual({ ...next, orders: next.orders.map((item) => ({ ...item, lockedAt: null })) });
    expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('v27 yedeği (VACUUM INTO) geri yüklenir; fiyat tabloları yedekle birlikte gelir', () => {
    const next = state();
    const source = written(next);
    const backupPath = path.join(tmpDir, 'v27.db');
    writeBackupFile(source, backupPath, T0);

    const candidate = openNodeDb(backupPath);
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, orderCount: 1 });
    candidate.close();

    const live = openNodeDb();
    migrate(live);
    restoreFromFile(live, backupPath, T0);
    expect(loadAll(live)).toStrictEqual(next);
    expect(live.all<{ n: number }>('SELECT COUNT(*) AS n FROM layer_prices')[0].n).toBe(3);
  });
});
