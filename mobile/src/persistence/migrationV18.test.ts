import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { buildContractSnapshot } from '@shared/domain/contract';
import { defaultShopSettings } from '@shared/domain/catalog';
import type { Signature } from '@shared/domain/signature';
import { archiveCustomer } from '../store/archiveCustomer';
import { useBackupStore } from '../store/backupStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { deleteCustomer } from '../store/deleteCustomer';
import { useMeasurementStore } from '../store/measurementStore';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { getAppDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';
import { stripSync } from './testing/stripSync';

// Teslim Revize S2: silinen kişisel veri temizlenir (tombstone + migration v18).
jest.mock('./expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
}));

const BOX = 412;
const T0 = '2026-11-04T08:00:00.000Z';
const T1 = '2026-11-04T09:00:00.000Z';
const SIG: Signature = { width: 1000, height: 400, strokes: [[10, 20, 300, 20]] };
const FAKE_ID = '11111111110';
const NAME = 'Zeytin Deneme';
const PHONE = '0555 000 00 00';
const ADDRESS = 'Deneme Mah. 1';
const NOTE = 'gizli-not-metni';
const TERMS = 'gizli-odeme-sarti';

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

/** Her tablonun ham satır dökümü, tek metin. */
function dump(db: Db): string {
  const tables = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
  return tables.map((t) => JSON.stringify(db.all<Record<string, SqlValue>>(`SELECT * FROM ${t.name}`))).join('\n');
}

/** Müşteri + kilitli, imzalı, TC'li, notlu sipariş. */
function buildSignedOrder(customerName: string, phone: string, address: string): { customerId: string; orderId: string } {
  const customerId = cs().addCustomer({ name: customerName, phone, address })!;
  const orderId = ms().createOrder(customerId);
  ms().addRoom();
  ms().addWindow(BOX);
  ms().addTul(ms().rooms[0].windows[0].id);
  ms().setOrderNote(orderId, NOTE);
  ms().setOrderPaymentTerms(orderId, TERMS);
  ms().lockOrder(orderId, T0);
  const order = ms().orders.find((o) => o.id === orderId)!;
  const snapshot = buildContractSnapshot({
    order,
    customer: cs().customers.find((c) => c.id === customerId)!,
    shop: cat().settings,
    clauses: cat().contractClauses,
    fabrics: [],
    pleatTypes: [],
  });
  expect(ms().signContract(orderId, 'customer', SIG, snapshot, T1, FAKE_ID)).toBe(true);
  expect(ms().signContract(orderId, 'seller', SIG, snapshot, T1)).toBe(true);
  return { customerId, orderId };
}

function startOn(db: Db): void {
  expect(startPersistence({ openDb: () => db, onSaveFailed: jest.fn() })).toEqual({ ok: true });
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v18-'));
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

describe('tombstone kişisel veriyi temizler (S2)', () => {
  it('imzalı + TC li sipariş silinince sözleşme satırında TC, imza, görüntü yok; ham dökümde değer aranır, bulunmaz', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const { customerId, orderId } = buildSignedOrder(NAME, PHONE, ADDRESS);
    expect(dump(db)).toContain(FAKE_ID);

    archiveCustomer(customerId, new Date(T1));
    expect(deleteCustomer(customerId)).toBe(true);

    const contract = getAppDb().all<Record<string, SqlValue>>('SELECT * FROM order_contracts WHERE id = ?', [orderId])[0];
    expect(contract).toMatchObject({
      deleted: 1,
      snapshot: '',
      customer_signature: null,
      customer_signed_at: null,
      seller_signature: null,
      seller_signed_at: null,
      customer_national_id: null,
      reopened_at: null,
    });
    const customer = getAppDb().all<Record<string, SqlValue>>('SELECT * FROM customers WHERE id = ?', [customerId])[0];
    expect(customer).toMatchObject({ deleted: 1, name: '', phone: null, address: null });
    const orderRow = getAppDb().all<Record<string, SqlValue>>('SELECT * FROM orders WHERE id = ?', [orderId])[0];
    expect(orderRow).toMatchObject({ deleted: 1, note: null, payment_terms: null });

    const text = dump(db);
    for (const secret of [FAKE_ID, NAME, PHONE, ADDRESS, NOTE, TERMS, 'strokes']) {
      expect(text).not.toContain(secret);
    }
  });

  it('yalnız sipariş silinince (müşteri kalır) sözleşme ve not temizlenir, müşteri canlı kalır', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const { customerId, orderId } = buildSignedOrder(NAME, PHONE, ADDRESS);
    expect(ms().deleteOrder(orderId)).toBe(true);

    const text = dump(db);
    for (const secret of [FAKE_ID, NOTE, TERMS]) expect(text).not.toContain(secret);
    expect(cs().customers.find((c) => c.id === customerId)!.name).toBe(NAME);
    expect(text).toContain(NAME);
  });

  it('"İmzaları Sil ve Aç": sözleşme satırında TC ve imza yok', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const { orderId } = buildSignedOrder(NAME, PHONE, ADDRESS);
    ms().unlockOrder(orderId);

    const row = getAppDb().all<Record<string, SqlValue>>('SELECT * FROM order_contracts WHERE id = ?', [orderId])[0];
    expect(row).toMatchObject({ deleted: 1, snapshot: '', customer_signature: null, customer_national_id: null, seller_signature: null });
    expect(dump(db)).not.toContain(FAKE_ID);
    // Sipariş canlı kalır, notu yerinde.
    expect(ms().orders.find((o) => o.id === orderId)!.note).toBe(NOTE);
  });

  it('yedek dosyasında silinmiş kişinin adı ve TC si yok; canlı kayıt yedekte var; geri yüklenir', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const gone = buildSignedOrder(NAME, PHONE, ADDRESS);
    const keep = buildSignedOrder('Kalan Kisi', '0555 111 11 11', 'Baska Mah. 2');
    archiveCustomer(gone.customerId, new Date(T1));
    expect(deleteCustomer(gone.customerId)).toBe(true);

    const target = path.join(tmpDir, 'yedek.db');
    writeBackupFile(getAppDb(), target, T1);
    const backup = openFile('yedek.db');
    const text = dump(backup);
    expect(text).not.toContain(NAME);
    expect(text).not.toContain(PHONE);
    expect(text).toContain('Kalan Kisi');
    expect(text).toContain(FAKE_ID); // canlı kaydın TC si korunur

    expect(inspectBackup(backup)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
    backup.close();
    restoreFromFile(getAppDb(), target, T1);
    const reloaded = loadAll(getAppDb());
    expect(reloaded.customers.map((c) => c.id)).toEqual([keep.customerId]);
    expect(reloaded.orders.map((o) => o.id)).toEqual([keep.orderId]);
  });

  it('silinmiş müşteri ve sipariş yeniden yüklenince görünmez; canlı kayıtlar sağlam', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const gone = buildSignedOrder(NAME, PHONE, ADDRESS);
    const keep = buildSignedOrder('Kalan Kisi', '0555 111 11 11', 'Baska Mah. 2');
    const keepContract = ms().orders.find((o) => o.id === keep.orderId)!.contract;
    archiveCustomer(gone.customerId, new Date(T1));
    expect(deleteCustomer(gone.customerId)).toBe(true);

    resetPersistenceForTests();
    resetStores();
    startOn(db);
    expect(cs().customers.map((c) => c.id)).toEqual([keep.customerId]);
    expect(ms().orders.map((o) => o.id)).toEqual([keep.orderId]);
    expect(ms().orders[0].contract).toStrictEqual(keepContract);
    expect(ms().orders[0].contract!.customerNationalId).toBe(FAKE_ID);
  });

  it('dirilme: aynı id ile geri gelen sözleşme satırına bütün alanlar yazılır', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const { orderId } = buildSignedOrder(NAME, PHONE, ADDRESS);
    ms().unlockOrder(orderId); // sözleşme tombstone
    expect(ms().orders.find((o) => o.id === orderId)!.contract).toBeNull();
    ms().lockOrder(orderId, T0);
    const snapshot = buildContractSnapshot({
      order: ms().orders.find((o) => o.id === orderId)!,
      customer: cs().customers[0],
      shop: cat().settings,
      clauses: [],
      fabrics: [],
      pleatTypes: [],
    });
    expect(ms().signContract(orderId, 'customer', SIG, snapshot, T1, FAKE_ID)).toBe(true);

    const row = getAppDb().all<Record<string, SqlValue>>('SELECT * FROM order_contracts WHERE id = ?', [orderId])[0];
    expect(row).toMatchObject({ deleted: 0, customer_national_id: FAKE_ID, customer_signed_at: T1 });
    expect(String(row.snapshot).length).toBeGreaterThan(2);
    expect(loadAll(getAppDb()).orders.find((o) => o.id === orderId)!.contract!.customerNationalId).toBe(FAKE_ID);
  });
});

describe('migration v18 (S2)', () => {
  const NOW = '2026-11-04T10:00:00.000Z';

  function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
    const columns = Object.keys(row);
    db.run(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
      columns.map((column) => row[column]),
    );
  }

  function v17Db(file?: string): Db {
    const db = openNodeDb(file);
    for (let index = 0; index < 17; index += 1) db.exec(MIGRATIONS[index]);
    db.exec('PRAGMA user_version = 17');
    db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
    insert(db, 'customers', { id: 'c-live', name: 'Canli', phone: '1', address: 'a', created_at: NOW, updated_at: NOW });
    insert(db, 'customers', { id: 'c-gone', name: 'Silinmis', phone: '2', address: 'b', created_at: NOW, updated_at: NOW, deleted: 1 });
    insert(db, 'orders', { id: 'o-live', customer_id: 'c-live', number: 1, status: 'measuring', order_date: NOW, note: 'canli-not', payment_terms: 'canli-sart', locked_at: NOW, updated_at: NOW });
    insert(db, 'orders', { id: 'o-gone', customer_id: 'c-gone', number: 2, status: 'measuring', order_date: NOW, note: 'eski-not', payment_terms: 'eski-sart', updated_at: NOW, deleted: 1 });
    const contract = {
      snapshot: '{"x":1}',
      customer_signature: '{"s":1}',
      customer_signed_at: NOW,
      seller_signature: '{"s":2}',
      seller_signed_at: NOW,
      customer_national_id: FAKE_ID,
      reopened_at: NOW,
      updated_at: NOW,
    };
    insert(db, 'order_contracts', { id: 'o-live', order_id: 'o-live', ...contract });
    insert(db, 'order_contracts', { id: 'o-gone', order_id: 'o-gone', ...contract, deleted: 1 });
    return db;
  }

  it('silinmiş satırlar temizlenir, canlı satırlar aynen; ikinci migrate no-op', () => {
    const db = v17Db();
    const live = () => [
      stripSync(db.all<Record<string, unknown>>('SELECT * FROM customers WHERE deleted = 0')),
      stripSync(withPrices<Record<string, unknown>>(db, 'orders', 'WHERE deleted = 0')).map(({ discount_divisor: _divisor, deposit_method: _depositMethod, ...rest }) => rest),
      stripSync(db.all<Record<string, unknown>>('SELECT * FROM order_contracts WHERE deleted = 0')),
    ];
    const liveBefore = live();
    migrate(db);
    expect(readUserVersion(db)).toBe(32);
    expect(CURRENT_SCHEMA_VERSION).toBe(32);

    expect(db.all('SELECT * FROM customers WHERE deleted = 1')[0]).toMatchObject({ name: '', phone: null, address: null });
    expect(db.all('SELECT * FROM orders WHERE deleted = 1')[0]).toMatchObject({ note: null, payment_terms: null });
    expect(db.all('SELECT * FROM order_contracts WHERE deleted = 1')[0]).toMatchObject({
      snapshot: '',
      customer_signature: null,
      customer_signed_at: null,
      seller_signature: null,
      seller_signed_at: null,
      customer_national_id: null,
      reopened_at: null,
    });
    // Eksik ama sözleşme kaydı olan eski kilit v32'de de kalır (MT §8).
    expect(live()).toStrictEqual(liveBefore);
    expect(dump(db)).not.toContain('Silinmis');

    const afterFirst = dump(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(32);
    expect(dump(db)).toBe(afterFirst);
    db.close();
  });

  it('v17 yedeği açılır: sürüm 18e çıkar, silinmiş satır temiz, canlı satır yerinde', () => {
    const file = path.join(tmpDir, 'v17.db');
    v17Db(file).close();
    const candidate = openFile('v17.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
    expect(readUserVersion(candidate)).toBe(32);
    expect(dump(candidate)).not.toContain('Silinmis');
    expect(dump(candidate)).toContain(FAKE_ID); // canlı sözleşme
  });
});
