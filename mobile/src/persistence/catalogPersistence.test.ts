import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings, type Fabric } from '@shared/domain/catalog';
import { emptyPricing } from '@shared/domain/product';
import type { ProductLayer, Window } from '@shared/domain/types';
import { useBackupStore } from '../store/backupStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db } from '@shared/persistence/db';
import { diffCatalog } from './diff';
import { loadAll } from './loadAll';
import { MIGRATIONS, migrate } from './migrations';
import { createPersister } from './persister';
import { getAppDb, reloadFromDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';

// Bkz. startPersistence.test.ts: `expoDb` jest ortamında çözülmez, `openDb` hep verilir.
jest.mock('./expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

const BOX = 412;
const T0 = '2026-10-10T08:00:00.000Z';
const T1 = '2026-10-10T09:00:00.000Z';

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();
const cat = () => useCatalogStore.getState();

let tmpDir: string;
let opened: Db[];

function resetStores() {
  useCustomerStore.setState({ customers: [] });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
  useBackupStore.setState({ lastBackupAt: null });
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

function openFile(name: string): Db {
  const db = openNodeDb(path.join(tmpDir, name));
  opened.push(db);
  return db;
}

function startOn(db: Db): void {
  expect(startPersistence({ openDb: () => db, onSaveFailed: jest.fn() })).toEqual({ ok: true });
}

function lastWindow(): Window {
  const windows = ms().rooms.find((room) => room.id === ms().selectedRoomId)!.windows;
  return windows[windows.length - 1];
}

/**
 * Fiyatlı ağaç: katalog (iki kumaş, iki pile, pay) + tül (pile, elle miktar),
 * fon, iki güneşlik, stor (m2 kumaş).
 */
function buildPricedTree(): void {
  cat().setFabricAllowance(20);
  cat().addPleatType("3'lü", '3');
  cat().addPleatType('Amerikan', '2,5');
  const mt = cat().addFabric({ category: 'fabric', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt', unitPrice: 670 }, T0)!;
  const m2 = cat().addFabric({ category: 'fabric', brand: 'Işık', model: 'Stor', color: '', unit: 'm2', unitPrice: null }, T0)!;

  const customerId = cs().addCustomer({ name: 'Ayşe', phone: '1', address: 'x' })!;
  ms().createOrder(customerId);
  ms().addRoom();
  ms().addWindow(BOX);
  const wid = lastWindow().id;
  for (const segment of lastWindow().widthSegments.slice(1)) ms().removeSegment(wid, segment.id);
  ms().setSegmentWidth(wid, lastWindow().widthSegments[0].id, 317);

  ms().addTul(wid);
  ms().setLayerFabric(wid, lastWindow().productLayers[0].id, mt);
  ms().setLayerPleat(wid, lastWindow().productLayers[0].id, cat().pleatTypes[0].id);
  ms().setLayerQuantity(wid, lastWindow().productLayers[0].id, 9.7); // elle mod

  ms().addFon(wid, 'left');
  ms().addGuneslik(wid);
  ms().addGuneslik(wid);
  ms().setProductSize(wid, lastWindow().productLayers[3].id, 'width', 325);

  ms().addMechanical(wid, 'stor');
  const stor = lastWindow().productLayers[4];
  ms().setProductSize(wid, stor.id, 'width', 120);
  ms().setProductSize(wid, stor.id, 'height', 150);
  ms().setLayerFabric(wid, stor.id, m2);
  ms().setLayerUnitPrice(wid, stor.id, 410);
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-catalog-'));
  opened = [];
  resetPersistenceForTests();
  resetStores();
});

afterEach(() => {
  resetPersistenceForTests();
  for (const db of opened) {
    try {
      db.close();
    } catch {
      // zaten kapalı
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('katman fiyatı gidiş-dönüşü', () => {
  it('her tipin pricing alanı yazılır ve aynen okunur (null/false dahil)', () => {
    const pricing = { ...emptyPricing(), quantity: 9.7, quantityManual: true, unitPrice: 670 };
    const layers: ProductLayer[] = [
      { id: 'p1', type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, width: null, height: null, pricing, note: null },
      { id: 'p2', type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null }, width: 250, height: null, pricing: emptyPricing(), note: 'n' },
      { id: 'p3', type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null }, side: 'left', width: 1, height: 2, pricing, note: null },
      { id: 'p4', type: 'jaluzi', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, material: null, variant: null, drive: { kind: null, power: null, side: null }, ribbon: false, ribbonColor: null, zigil: null }, chainSide: null, width: 1, height: 2, pricing: { ...pricing, quantityManual: false }, note: null, segmentId: null },
    ];
    const db = openNodeDb();
    migrate(db);
    // FK: kumaş/pile referansı olmayan satırlar, bu yüzden pricing\'te fabricId null
    const win: Window = {
      id: 'w1',
      sortIndex: 0,
      widthSegments: [{ id: 's1', sortIndex: 0, kind: 'wall', width: 1, note: null }],
      leftHeight: null,
      rightHeight: null,
      productLayers: layers,
      canvasPosition: { x: 0, y: 0 },
      note: null,
    };
    const state = {
      customers: [{ id: 'c1', name: 'A', phone: '1', address: 'x', createdAt: T0, archivedAt: null }],
      orders: [
        {
          id: 'o1',
          customerId: 'c1',
          number: 1,
          status: 'measuring' as const,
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
          rooms: [{ id: 'r1', sortIndex: 0, name: 'Oda 1', windows: [win] }],
        },
      ],
      brands: [], fabrics: [],
      pleatTypes: [], productVariants: [], contractClauses: [],
      settings: defaultShopSettings(),
    };

    expect(createPersister(db, undefined, () => T0).flush(state)).toEqual({ status: 'written' });

    expect(loadAll(db)).toStrictEqual(state);
  });
});

describe('katalog yazımı', () => {
  it('kumaş, pile ve ayar gidiş-dönüşü; ayar satırı yokken varsayılan (pay null)', () => {
    const db = openNodeDb();
    migrate(db);
    expect(loadAll(db).settings).toEqual(defaultShopSettings());

    const fabrics: Fabric[] = [
      {
        id: 'f1',
        category: 'fabric',
        brand: 'Taç', brandId: null,
        model: 'Gold',
        color: null,
        unit: 'mt',
        unitPrice: null,
        priceUpdatedAt: null,
        lastUsedAt: T1,
        createdAt: T0,
        archivedAt: T1,
      },
    ];
    const state = {
      customers: [],
      orders: [],
      brands: [],
      fabrics,
      pleatTypes: [{ id: 'pl1', sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null }],
      productVariants: [], contractClauses: [],
      settings: { ...defaultShopSettings(), fabricAllowanceCm: 0 },
    };
    createPersister(db, undefined, () => T0).flush(state);

    expect(loadAll(db)).toStrictEqual(state);
    expect(db.all('SELECT id FROM shop_settings')).toHaveLength(1);
  });

  it('diffCatalog: referanslar aynıysa boş; ayar tek satırdır (aynı id\'ye upsert)', () => {
    const base = { brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() };
    expect(diffCatalog(base, base)).toEqual([]);

    const ops = diffCatalog(base, { ...base, settings: { ...defaultShopSettings(), fabricAllowanceCm: 20 } });
    expect(ops).toEqual([
      { kind: 'upsert', table: 'shop_settings', row: { id: 'shop', fabric_allowance_cm: 20, shop_name: null, shop_address: null, shop_phone: null, shop_logo: null, shop_tax_office: null, shop_tax_number: null, min_plise_m2: null, min_mechanical_m2: null, quantity_round_step: null, ribbon_spacing_cm: null, delivery_reminder_days: null } },
    ]);
  });

  it('tek flush içinde yeni kumaş + pile + ona bağlı katman: katalog önce yazılır (FK)', () => {
    const db = openNodeDb();
    migrate(db);
    const fabric: Fabric = {
      id: 'f1',
      category: 'fabric',
      brand: 'Taç', brandId: null,
      model: 'Gold',
      color: null,
      unit: 'mt',
      unitPrice: 670,
      priceUpdatedAt: T0,
      lastUsedAt: T0,
      createdAt: T0,
      archivedAt: null,
    };
    const layer: ProductLayer = {
      id: 'p1',
      type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null },
      width: null,
      height: null,
      pricing: { ...emptyPricing(), fabricId: 'f1', variantId: null, pleatTypeId: 'pl1', unitPrice: 670 },
      note: null,
    };
    const win: Window = {
      id: 'w1',
      sortIndex: 0,
      widthSegments: [],
      leftHeight: null,
      rightHeight: null,
      productLayers: [layer],
      canvasPosition: { x: 0, y: 0 },
      note: null,
    };
    const state = {
      customers: [{ id: 'c1', name: 'A', phone: '1', address: 'x', createdAt: T0, archivedAt: null }],
      orders: [
        {
          id: 'o1',
          customerId: 'c1',
          number: 1,
          status: 'draft' as const,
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
          rooms: [{ id: 'r1', sortIndex: 0, name: 'Oda 1', windows: [win] }],
        },
      ],
      brands: [],
      fabrics: [fabric],
      pleatTypes: [{ id: 'pl1', sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null }],
      productVariants: [], contractClauses: [],
      settings: defaultShopSettings(),
    };

    expect(createPersister(db, undefined, () => T0).flush(state)).toEqual({ status: 'written' });
    expect(loadAll(db)).toStrictEqual(state);
  });

  it('store eylemleriyle kurulan fiyatlı ağaç veritabanıyla birebir eşit', () => {
    const db = openNodeDb();
    migrate(db);
    startOn(db);
    buildPricedTree();

    expect(db.all('SELECT id FROM product_layers WHERE fabric_id IS NOT NULL')).toHaveLength(2);
    expect(loadAll(db).fabrics).toStrictEqual(cat().fabrics);
    expect(loadAll(db).pleatTypes).toStrictEqual(cat().pleatTypes);
    expect(loadAll(db).settings).toStrictEqual(cat().settings);
    expect(loadAll(db).orders).toStrictEqual(ms().orders);
  });

  it('catalogStore eylemleri tek yazım yoluyla yazılır: yalnız-UI değişikliği yazım üretmez', () => {
    const inner = openNodeDb();
    migrate(inner);
    let writes = 0;
    const db: Db = { ...inner, run: (sql, params) => { writes += 1; inner.run(sql, params); } };
    startOn(db);

    cat().setFabricAllowance(20);
    expect(writes).toBe(1);
    cat().setFabricAllowance(20); // aynı değer
    expect(writes).toBe(1);

    cat().addPleatType("3'lü", '3');
    expect(writes).toBe(2);
    cat().archivePleatType(cat().pleatTypes[0].id, T1);
    expect(loadAll(inner).pleatTypes[0].archivedAt).toBe(T1);
    expect(inner.all('SELECT id FROM pleat_types WHERE deleted = 1')).toEqual([]); // arşiv, silme değil
  });

  it('yeniden açılışta catalogStore veritabanından dolar', () => {
    const db = openNodeDb();
    migrate(db);
    startOn(db);
    buildPricedTree();
    const fabrics = cat().fabrics;
    const pleats = cat().pleatTypes;
    const orders = ms().orders;

    resetPersistenceForTests();
    resetStores();
    startOn(db);

    expect(cat().fabrics).toStrictEqual(fabrics);
    expect(cat().pleatTypes).toStrictEqual(pleats);
    expect(cat().settings).toStrictEqual({ ...defaultShopSettings(), fabricAllowanceCm: 20 });
    expect(ms().orders).toStrictEqual(orders);
  });
});

describe('yedek + katalog', () => {
  it('v3 veritabanı: kumaş + pile + ayar + fiyatlı katman -> yedek -> değiştir -> geri yükle = aynısı', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    buildPricedTree();
    const before = loadAll(db);
    const target = path.join(tmpDir, 'yedek.db');
    writeBackupFile(db, target, T0);

    // sonradan: kumaşı arşivle, pay değiştir, fiyatı değiştir
    cat().archiveFabric(cat().fabrics[0].id, T1);
    cat().setFabricAllowance(99);
    ms().selectOrder(ms().orders[0].id);
    ms().selectRoom(ms().orders[0].rooms[0].id);
    ms().setLayerUnitPrice(lastWindow().id, lastWindow().productLayers[0].id, 1);
    expect(loadAll(db)).not.toStrictEqual(before);

    const candidate = openFile('yedek.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    restoreFromFile(db, target, T0);
    expect(loadAll(db)).toStrictEqual(before);

    reloadFromDb();
    expect(cat().fabrics).toStrictEqual(before.fabrics);
    expect(cat().pleatTypes).toStrictEqual(before.pleatTypes);
    expect(cat().settings).toStrictEqual({ ...defaultShopSettings(), fabricAllowanceCm: 20 });
    expect(ms().orders).toStrictEqual(before.orders);
    // geri yüklemeden sonra yeni katalog değişikliği doğru yazılır
    cat().setFabricAllowance(25);
    expect(loadAll(getAppDb()).settings).toEqual({ ...defaultShopSettings(), fabricAllowanceCm: 25 });
  });

  it('v2 yedeği v3 uygulamaya geri yüklenir: ağaç yerinde, katalog boş', () => {
    // v2 aday: yalnız ilk iki migration
    const v2 = openFile('eski.db');
    v2.exec(MIGRATIONS[0]);
    v2.exec(MIGRATIONS[1]);
    v2.exec('PRAGMA user_version = 2');
    v2.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    v2.run("INSERT INTO customers (id, name, phone, address, created_at, updated_at) VALUES ('c1', 'Ayşe', '1', 'x', ?, ?)", [T0, T0]);
    v2.run("INSERT INTO orders (id, customer_id, number, status, order_date, updated_at) VALUES ('o1', 'c1', 1, 'measuring', ?, ?)", [T0, T0]);
    v2.run("INSERT INTO rooms (id, order_id, sort_index, name, updated_at) VALUES ('r1', 'o1', 0, 'Salon', ?)", [T0]);
    v2.run("INSERT INTO windows (id, room_id, sort_index, canvas_x, canvas_y, updated_at) VALUES ('w1', 'r1', 0, 0, 0, ?)", [T0]);
    v2.run("INSERT INTO product_layers (id, window_id, sort_index, type, width, note, updated_at) VALUES ('p1', 'w1', 0, 'tul', 250, 'eski tül', ?)", [T0]);
    v2.close();

    const live = openFile('live.db');
    migrate(live);
    startOn(live);
    buildPricedTree(); // canlıda katalog dolu
    expect(cat().fabrics).toHaveLength(2);

    const candidate = openFile('eski.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0, customerCount: 1, orderCount: 1 });
    candidate.close();
    restoreFromFile(live, path.join(tmpDir, 'eski.db'), T0);
    reloadFromDb();

    expect(cs().customers.map((c) => c.name)).toEqual(['Ayşe']);
    const layer = ms().orders[0].rooms[0].windows[0].productLayers[0];
    expect(layer).toStrictEqual({
      id: 'p1',
      type: 'tul',
      width: 250,
      height: null,
      pricing: emptyPricing(),
      note: 'eski tül',
      included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null,
      addons: [],
      options: { color: null, gather: null },
    });
    expect(cat().fabrics).toEqual([]);
    expect(cat().pleatTypes).toEqual([]);
    expect(cat().settings).toEqual(defaultShopSettings());
  });
});

describe('firma bilgisi (PDF Belge D1)', () => {
  it('logo kalıcı: yazılır, yeniden açılışta yerinde, kaldırınca NULL', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const db = openFile('logo.db');
    migrate(db);
    startOn(db);

    cat().setShopInfo({ name: 'Yıldırım Perde', address: '', phone: '', logo: png });
    expect(loadAll(getAppDb()).settings.shopLogo).toBe(png);
    expect(getAppDb().all<Record<string, unknown>>('SELECT shop_logo FROM shop_settings')[0].shop_logo).toBe(png);

    resetPersistenceForTests();
    startOn(db);
    expect(cat().settings.shopLogo).toBe(png);

    cat().setShopInfo({ name: 'Yıldırım Perde', address: '', phone: '', logo: null });
    expect(getAppDb().all<Record<string, unknown>>('SELECT shop_logo FROM shop_settings')[0].shop_logo).toBeNull();
  });

  it('setShopInfo kalıcı yazım üretir; yeniden açılışta yerinde; boşaltınca NULL', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);

    cat().setShopInfo({ name: ' Yıldırım Perde ', address: 'Atatürk Cd. 5', phone: '0532' });
    expect(loadAll(getAppDb()).settings).toStrictEqual({
      fabricAllowanceCm: null,
      shopName: 'Yıldırım Perde',
      shopAddress: 'Atatürk Cd. 5',
      shopPhone: '0532',
      shopLogo: null,
      shopTaxOffice: null,
      shopTaxNumber: null,
      minPliseM2: null,
      minMechanicalM2: null,
      quantityRoundStep: null,
      ribbonSpacingCm: null,
      deliveryReminderDays: null,
    });
    const row = getAppDb().all<Record<string, unknown>>('SELECT * FROM shop_settings')[0];
    expect(row.shop_name).toBe('Yıldırım Perde');

    resetPersistenceForTests();
    resetStores();
    startOn(db);
    expect(cat().settings.shopName).toBe('Yıldırım Perde');

    cat().setShopInfo({ name: '', address: '', phone: '' });
    const emptied = getAppDb().all<Record<string, unknown>>('SELECT * FROM shop_settings')[0];
    expect(emptied.shop_name).toBeNull();
    expect(emptied.shop_address).toBeNull();
    expect(emptied.shop_phone).toBeNull();
  });

  it('yedek gidiş-dönüşü firma bilgisiyle', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    cat().setShopInfo({ name: 'Yıldırım Perde', address: 'Atatürk Cd. 5', phone: '0532' });
    cat().setFabricAllowance(20);
    const target = path.join(tmpDir, 'yedek.db');
    writeBackupFile(db, target, T0);

    cat().setShopInfo({ name: 'Başka', address: '', phone: '' });
    const candidate = openFile('yedek.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    restoreFromFile(db, target, T0);
    reloadFromDb();

    expect(cat().settings).toStrictEqual({
      fabricAllowanceCm: 20,
      shopName: 'Yıldırım Perde',
      shopAddress: 'Atatürk Cd. 5',
      shopPhone: '0532',
      shopLogo: null,
      shopTaxOffice: null,
      shopTaxNumber: null,
      minPliseM2: null,
      minMechanicalM2: null,
      quantityRoundStep: null,
      ribbonSpacingCm: null,
      deliveryReminderDays: null,
    });
  });

  it('v5 yedeği v6 uygulamaya açılır: pay yerinde, firma bilgisi null', () => {
    const v5 = openFile('v5.db');
    for (let index = 0; index < 5; index += 1) v5.exec(MIGRATIONS[index]);
    v5.exec('PRAGMA user_version = 5');
    v5.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    v5.run("INSERT INTO shop_settings (id, fabric_allowance_cm, updated_at) VALUES ('shop', 20, ?)", [T0]);
    v5.close();

    const live = openFile('live.db');
    migrate(live);
    startOn(live);
    cat().setShopInfo({ name: 'Canlıdaki', address: 'x', phone: 'y' });

    const candidate = openFile('v5.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    restoreFromFile(live, path.join(tmpDir, 'v5.db'), T0);
    reloadFromDb();

    expect(cat().settings).toStrictEqual({ fabricAllowanceCm: 20, shopName: null, shopAddress: null, shopPhone: null, shopLogo: null, shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ribbonSpacingCm: null, deliveryReminderDays: null });
  });
});

describe('sözleşme maddeleri (Sözleşme + İmza C1)', () => {
  it('eylemler kalıcı yazım üretir; arşiv silme değil; yeniden açılışta yerinde', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);

    const a = cat().addContractClause('Teslim 20 gündür.')!;
    const b = cat().addContractClause('Birinci satır\nİkinci satır')!;
    cat().addContractClause('Son madde');
    cat().updateContractClause(a, 'Teslim 25 gündür.');
    cat().removeContractClause(b, T1);

    const rows = getAppDb().all<Record<string, unknown>>(
      'SELECT id, sort_index, text, archived_at, deleted FROM contract_clauses ORDER BY sort_index',
    );
    expect(rows.map((row) => [row.sort_index, row.text, row.archived_at, row.deleted])).toEqual([
      [0, 'Teslim 25 gündür.', null, 0],
      [1, 'Birinci satır\nİkinci satır', T1, 0],
      [2, 'Son madde', null, 0],
    ]);

    const clauses = cat().contractClauses;
    resetPersistenceForTests();
    resetStores();
    expect(cat().contractClauses).toEqual([]);
    startOn(db);
    expect(cat().contractClauses).toStrictEqual(clauses);
  });

  it('yedek gidiş-dönüşü: yedekten sonra eklenen/silinen madde geri yüklemede yedekteki haline döner', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    cat().addContractClause('Birinci');
    cat().addContractClause('İkinci');
    const saved = cat().contractClauses;
    const target = path.join(tmpDir, 'yedek.db');
    writeBackupFile(db, target, T0);

    cat().addContractClause('Sonradan');
    cat().removeContractClause(saved[0].id, T1);

    const candidate = openFile('yedek.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    restoreFromFile(db, target, T0);
    reloadFromDb();

    expect(cat().contractClauses).toStrictEqual(saved);
  });

  it('v6 yedeği v7 uygulamaya açılır: maddeler boş, firma bilgisi yerinde', () => {
    const v6 = openFile('v6.db');
    for (let index = 0; index < 6; index += 1) v6.exec(MIGRATIONS[index]);
    v6.exec('PRAGMA user_version = 6');
    v6.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    v6.run(
      "INSERT INTO shop_settings (id, fabric_allowance_cm, shop_name, updated_at) VALUES ('shop', 20, 'Yıldırım Perde', ?)",
      [T0],
    );
    v6.close();

    const live = openFile('live.db');
    migrate(live);
    startOn(live);
    cat().addContractClause('Canlıdaki madde');

    const candidate = openFile('v6.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    restoreFromFile(live, path.join(tmpDir, 'v6.db'), T0);
    reloadFromDb();

    expect(cat().contractClauses).toEqual([]);
    expect(cat().settings.shopName).toBe('Yıldırım Perde');
  });
});
