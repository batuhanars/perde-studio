import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings } from '@shared/domain/catalog';
import type { Order } from '@shared/domain/order';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll, type PersistedState } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

// Teslim Revize AR: migration v24 (`order_payments`, kaporadan sonraki ödemeler).

const NOW = '2026-11-13T10:00:00.000Z';
const LATER = '2026-11-14T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** v23 şemasında küçük tablet durumu: kaporalı sipariş. */
function fillV23(db: Db): void {
  for (let index = 0; index < 23; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 23');
  db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, deposit: 12000, updated_at: NOW });
}

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: NOW, deliveryDate: null, modelNo: null, note: null, archivedAt: null,
    discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, deposit: 12000, depositMethod: null, payments: [], paymentTerms: null,
    lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [],
    ...overrides,
  };
}

function stateWith(o: Order): PersistedState {
  return {
    customers: [{ id: 'c1', name: 'Ayşe', phone: null, address: null, createdAt: NOW, archivedAt: null }],
    orders: [o],
    brands: [], fabrics: [],
    pleatTypes: [],
    productVariants: [],
    contractClauses: [],
    settings: defaultShopSettings(),
  };
}

describe('migration v24 (Teslim Revize AR)', () => {
  it('v23 veritabanı korunur, tablo boş açılır; eski siparişin ödemesi yok', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const db = openNodeDb();
    fillV23(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(db.all<Row>('SELECT id, deposit FROM order_prices')).toEqual([{ id: 'o1', deposit: 12000 }]);
    expect(db.all('SELECT * FROM order_payments')).toEqual([]);
    expect(db.all<Row>("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_order_payments_order'")).toHaveLength(1);
    const loaded = loadAll(db).orders[0];
    expect(loaded.deposit).toBe(12000);
    expect(loaded.payments).toEqual([]);
  });

  it('tutar 0 ya da eksi satır reddedilir; olmayan siparişe ödeme eklenemez', () => {
    const db = openNodeDb();
    fillV23(db);
    migrate(db);
    const base = { order_id: 'o1', paid_on: '2026-11-14', updated_at: NOW };
    expect(() => insert(db, 'order_payments', { id: 'p0', ...base, amount: 0 })).toThrow();
    expect(() => insert(db, 'order_payments', { id: 'p1', ...base, amount: -5 })).toThrow();
    expect(() => insert(db, 'order_payments', { id: 'p2', ...base, order_id: 'yok', amount: 5 })).toThrow();
  });

  it('gidiş-dönüş: tarihe göre artan, eşit tarihte ekleme sırası; tombstone ile silinir', () => {
    const db = openNodeDb();
    migrate(db);
    const persister = createPersister(db, undefined, () => NOW);
    const payments = [
      { id: 'a', paidOn: '2026-11-14', amount: 20000, method: null },
      { id: 'b', paidOn: '2026-11-17', amount: 500.5, method: null },
      { id: 'c', paidOn: '2026-11-17', amount: 300, method: null },
    ];
    const first = stateWith(order({ payments }));
    expect(persister.flush(first)).toEqual({ status: 'written' });
    expect(loadAll(db)).toStrictEqual(first);

    const second = stateWith(order({ payments: [payments[0], payments[2]] }));
    createPersister(db, first, () => LATER).flush(second);
    expect(loadAll(db)).toStrictEqual(second);
    expect(db.all<Row>('SELECT id, deleted, updated_at FROM order_payments ORDER BY id')).toEqual([
      { id: 'a', deleted: 0, updated_at: NOW },
      { id: 'b', deleted: 1, updated_at: LATER },
      { id: 'c', deleted: 0, updated_at: NOW },
    ]);
  });

  it('tarih düzeltilince sıra tarihe göre döner (satır yerinde güncellenir)', () => {
    const db = openNodeDb();
    migrate(db);
    const a = { id: 'a', paidOn: '2026-11-14', amount: 100, method: null };
    const b = { id: 'b', paidOn: '2026-11-16', amount: 200, method: null };
    const first = stateWith(order({ payments: [a, b] }));
    createPersister(db, undefined, () => NOW).flush(first);
    const moved = stateWith(order({ payments: [{ ...b, paidOn: '2026-11-13' }, a] }));
    createPersister(db, first, () => LATER).flush(moved);
    expect(loadAll(db).orders[0].payments.map((payment) => payment.id)).toEqual(['b', 'a']);
  });

  it('sipariş silinince ödemeleri de tombstone olur', () => {
    const db = openNodeDb();
    migrate(db);
    const first = stateWith(order({ payments: [{ id: 'a', paidOn: '2026-11-14', amount: 100, method: null }] }));
    createPersister(db, undefined, () => NOW).flush(first);
    createPersister(db, first, () => LATER).flush({ ...first, orders: [] });
    expect(db.all<Row>('SELECT id, deleted FROM order_payments')).toEqual([{ id: 'a', deleted: 1 }]);
    expect(loadAll(db).orders).toEqual([]);
  });

  describe('yedek', () => {
    let tmpDir: string;
    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v24-'));
    });
    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('eski (v23) yedek geri yüklenince ödeme yok, patlamaz; kapora durur', () => {
      const file = path.join(tmpDir, 'yedek-v23.db');
      const candidate = openNodeDb(file);
      fillV23(candidate);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      const stale = stateWith(order({ payments: [{ id: 'x', paidOn: '2026-11-14', amount: 1, method: null }] }));
      createPersister(live, undefined, () => NOW).flush(stale);
      restoreFromFile(live, file, NOW);
      const restored = loadAll(live).orders[0];
      expect(restored.deposit).toBe(12000);
      expect(restored.payments).toEqual([]);
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    });

    it('yeni yedek ödemeleri taşır (yaz -> yedekle -> geri yükle)', () => {
      const source = openNodeDb();
      migrate(source);
      const state = stateWith(order({ payments: [{ id: 'a', paidOn: '2026-11-14', amount: 20000, method: null }, { id: 'b', paidOn: '2026-11-18', amount: 7000, method: null }] }));
      createPersister(source, undefined, () => NOW).flush(state);
      const file = path.join(tmpDir, 'yedek-v24.db');
      writeBackupFile(source, file, NOW);

      const candidate = openNodeDb(file);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true, orderCount: 1 });
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      restoreFromFile(live, file, NOW);
      expect(loadAll(live)).toStrictEqual(state);
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    });
  });
});
