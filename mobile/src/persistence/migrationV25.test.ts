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

// Teslim Revize AU: migration v25 (`order_payments.method`, `orders.deposit_method`).

const NOW = '2026-11-14T10:00:00.000Z';
const LATER = '2026-11-15T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** v24 şemasında küçük tablet durumu: kaporalı sipariş + bir ödeme. */
function fillV24(db: Db): void {
  for (let index = 0; index < 24; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 24');
  db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, deposit: 12000, updated_at: NOW });
  insert(db, 'order_payments', { id: 'p1', order_id: 'o1', paid_on: '2026-11-14', amount: 20000, updated_at: NOW });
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

const TYPED = order({
  depositMethod: 'cash',
  payments: [
    { id: 'a', paidOn: '2026-11-14', amount: 20000, method: 'transfer' },
    { id: 'b', paidOn: '2026-11-15', amount: 500, method: null },
    { id: 'c', paidOn: '2026-11-16', amount: 300, method: 'card' },
  ],
});

describe('migration v25 (Teslim Revize AU)', () => {
  it('v24 veritabanı korunur; mevcut ödeme ve kapora türsüz (null) açılır', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const db = openNodeDb();
    fillV24(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(db.all<Row>('SELECT id, deposit, deposit_method FROM order_prices')).toEqual([{ id: 'o1', deposit: 12000, deposit_method: null }]);
    expect(db.all<Row>('SELECT id, amount, method FROM order_payments')).toEqual([{ id: 'p1', amount: 20000, method: null }]);
    const loaded = loadAll(db).orders[0];
    expect(loaded.deposit).toBe(12000);
    expect(loaded.depositMethod).toBeNull();
    expect(loaded.payments).toEqual([{ id: 'p1', paidOn: '2026-11-14', amount: 20000, method: null }]);
  });

  it('CHECK kısıtı yok: bilinmeyen değer yazılabilir, okunurken null olur', () => {
    const db = openNodeDb();
    fillV24(db);
    migrate(db);
    db.run("UPDATE order_payments SET method = 'cek'", []);
    db.run("UPDATE order_prices SET deposit_method = 'senet'", []);
    const loaded = loadAll(db).orders[0];
    expect(loaded.depositMethod).toBeNull();
    expect(loaded.payments[0].method).toBeNull();
  });

  it('gidiş-dönüş: türler korunur; tür değişince satır yerinde güncellenir', () => {
    const db = openNodeDb();
    migrate(db);
    const first = stateWith(TYPED);
    expect(createPersister(db, undefined, () => NOW).flush(first)).toEqual({ status: 'written' });
    expect(loadAll(db)).toStrictEqual(first);

    const second = stateWith({ ...TYPED, depositMethod: null, payments: TYPED.payments.map((payment) => (payment.id === 'a' ? { ...payment, method: 'card' as const } : payment)) });
    createPersister(db, first, () => LATER).flush(second);
    expect(loadAll(db)).toStrictEqual(second);
    expect(db.all<Row>("SELECT method, updated_at FROM order_payments WHERE id = 'a'")).toEqual([{ method: 'card', updated_at: LATER }]);
  });

  describe('yedek', () => {
    let tmpDir: string;
    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v25-'));
    });
    afterEach(() => {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // Windows'ta açık dosya tutamacı geç kapanabilir; temizlik test sonucunu etkilemez.
      }
    });

    it('eski (v24, sütunsuz) yedek geri yüklenince tür null, patlamaz', () => {
      const file = path.join(tmpDir, 'yedek-v24.db');
      const candidate = openNodeDb(file);
      fillV24(candidate);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      createPersister(live, undefined, () => NOW).flush(stateWith(TYPED));
      restoreFromFile(live, file, NOW);
      const restored = loadAll(live).orders[0];
      expect(restored.depositMethod).toBeNull();
      expect(restored.payments).toEqual([{ id: 'p1', paidOn: '2026-11-14', amount: 20000, method: null }]);
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    });

    it('yeni yedek gidiş-dönüşte türleri korur', () => {
      const source = openNodeDb();
      migrate(source);
      const state = stateWith(TYPED);
      createPersister(source, undefined, () => NOW).flush(state);
      const file = path.join(tmpDir, 'yedek-v25.db');
      writeBackupFile(source, file, NOW);

      const candidate = openNodeDb(file);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true, orderCount: 1 });
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      restoreFromFile(live, file, NOW);
      expect(loadAll(live)).toStrictEqual(state);
    });
  });
});
